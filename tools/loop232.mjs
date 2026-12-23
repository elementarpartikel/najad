import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { build } from "vite";

// Keep the worker, transport and Web Audio graph intact, also for the saved version.
const old = process.env.NAJAD_COMPARE_0231 === "1";
const src = old ? "/checks/src-0231/src" : "/src";
const input = "virtual:loop232";
const { output } = await build({
  configFile: false,
  logLevel: "error",
  publicDir: false,
  plugins: [
    {
      name: "loop232",
      resolveId: (id) => (id === input ? id : null),
      load: (id) =>
        id === input
          ? `import {editorTransport, device} from '${src}/audio.ts'
             import {synthPresets, synthVoice} from '${src}/synth.ts'
             window.engine = {editorTransport, device, synthPresets, synthVoice}`
          : null,
    },
  ],
  build: { write: false, rollupOptions: { input } },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!file)
      return route.fulfill({
        contentType: "text/html",
        body: `<script type="module" src="/${output.find((o) => o.isEntry).fileName}"></script>`,
      });
    const part = output.find((o) => o.fileName === file);
    return part
      ? route.fulfill({
          contentType: "text/javascript",
          body: part.code ?? part.source,
        })
      : route.abort();
  });
  await page.goto("http://127.0.0.1:4296/");
  const results = await page.evaluate(async () => {
    const { editorTransport, device, synthPresets, synthVoice } = window.engine;
    const rate = 44100;
    const starts = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (at, offset, ...args) {
      starts.push({
        at,
        offset,
        from: this.loopStart,
        end: this.loopEnd || this.buffer.duration,
      });
      return start.call(this, at, offset, ...args);
    };

    async function run(
      name,
      bpm,
      steps,
      offset,
      length,
      elapsed,
      note,
      block,
      recording = false,
    ) {
      starts.length = 0;
      const unit = 15 / bpm;
      const duration = Math.ceil(elapsed * unit + 0.3);
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(1, duration * rate, rate);
        }
        get state() {
          return this.done ? "closed" : "running";
        }
      };
      const ac = device();
      // In the two wrap tests the low A lies entirely in the discarded prefix.
      const synth = {
        ...synthPresets[0].patch,
        wave: "sine",
        detune: 0,
        release: 10,
      };
      let sound = {
        kind: 3,
        beats: steps / 4,
        voice: synthVoice,
        synth,
        notes: [
          [0, 57, 2],
          [note, 69, 3],
        ],
      };
      let failed = false;
      const session = editorTransport(
        { bpm, tracks: [], assets: {}, master: 1 },
        () => sound,
        0,
        recording,
        false,
        false,
        () => (failed = true),
        { offset, length },
      );
      async function wait(count) {
        for (let i = 0; !failed && i < 500 && starts.length < count; i++)
          await new Promise((resolve) => setTimeout(resolve, 10));
        if (failed || starts.length !== count)
          throw Error(name + " saknar start " + count);
      }
      await wait(1);
      let rendering;
      if (block) {
        // Suspend at an actual 128-frame quantum. The 6 ms lead lands just before wrap 8.
        const suspended = ac.suspend((block * 128) / rate);
        rendering = ac.startRendering();
        await suspended;
        if (ac.currentTime !== (block * 128) / rate)
          throw Error("Fel ljudblock " + (ac.currentTime * rate) / 128);
      } else {
        // Exercise positions finer than a render quantum, including the last fraction of a frame.
        Object.defineProperty(ac, "currentTime", {
          value: starts[0].at + elapsed * unit - 0.006,
        });
      }
      sound = { ...sound, synth: { ...synth, cutoff: 6000 } };
      await wait(2);
      if (rendering) await ac.resume();
      const pcm = (await (rendering ?? ac.startRendering())).getChannelData(0);
      session.stop();
      ac.done = true;
      const { at, offset: position, from, end } = starts[1];
      const signal = pcm.slice(
        Math.round((at + 0.04) * rate),
        Math.round((at + 0.14) * rate),
      );
      const hz =
        10 * signal.filter((v, i) => v > 0 && signal[i - 1] <= 0).length;
      const sourceStep = Math.ceil(steps * rate * unit) / rate / steps;
      const expected = recording
        ? ((offset + elapsed) % steps) * sourceStep
        : from + ((elapsed % length) / length) * (end - from);
      const difference = Math.abs(position - expected);
      const frameError =
        Math.min(difference, Math.abs(difference - (end - from))) * rate;
      return { name, position, from, end, hz, frameError };
    }
    return [
      await run("Helt", 120, 32, 0, 32, 9, 8),
      await run("Över skarv", 120, 32, 24, 16, 13, 4),
      await run("Inne i klippet", 51, 32, 16, 16, 1, 16),
      await run("Inspelning", 120, 32, 24, 16, 13, 4, undefined, true),
      await run("Sista bråkdelen", 51, 32, 16, 16, 16 - 1e-12, 16),
      await run("Ljudblock 16204", 143, 64, 8, 56, 8 * 56, 8, 16204),
    ];
  });
  console.table(results);
  assert.deepEqual(errors, []);
  for (const { name, position, from, end, hz, frameError } of results) {
    const bug =
      old && (name === "Sista bråkdelen" || name === "Ljudblock 16204");
    if (!bug)
      assert(frameError < 0.1, name + " fel i samplingsramar " + frameError);
    assert.equal(position >= from && position < end, !bug, name);
    assert(Math.abs(hz - (bug ? 220 : 440)) <= 10, name);
  }
} finally {
  await browser.close();
}
