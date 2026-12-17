// Loaded from the PWA cache only if a clip needs independent pitch/time processing.
type Stretch = AudioWorkletNode & {
  configure(config: { preset: string }): Promise<void>
  addBuffers(channels: Float32Array[], transfer: ArrayBufferLike[]): Promise<number>
  start(settings: { output: number; input: number; rate: number; semitones: number }): Promise<unknown>
}
const rate = 44100
export async function transform(channels: Float32Array[], frames: number, tempo: number, pitch: number) {
  const url = new URL('./stretch.js', document.baseURI).href
  const create = (await import(/* @vite-ignore */ url)).default
  create.moduleUrl = url
  // Leave room for analysis before the first sample, then discard the preroll.
  const skip = 8192,
    ac = new OfflineAudioContext(channels.length, frames + skip, rate)
  let timer = 0
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(Error('Ljudmotorn svarade inte. Prova ett kortare klipp.')), 12000)
  })
  let node: Stretch | undefined
  let closed = false
  try {
    node = await Promise.race<Stretch>([
      create(ac, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [channels.length] }).then(
        (created: Stretch) => {
          if (closed) created.port.close()
          return created
        },
      ),
      timeout,
    ])
    if (navigator.hardwareConcurrency <= 4)
      await Promise.race([node.configure({ preset: 'cheaper' }), timeout])
    await Promise.race([
      node.addBuffers(
        channels,
        channels.map((ch) => ch.buffer),
      ),
      timeout,
    ])
    await Promise.race([
      node.start({ output: skip / rate, input: 0, rate: tempo, semitones: pitch }),
      timeout,
    ])
    node.connect(ac.destination)
    const result = await Promise.race([ac.startRendering(), timeout])
    return channels.map((_, i) => result.getChannelData(i).subarray(skip))
  } finally {
    closed = true
    window.clearTimeout(timer)
    node?.disconnect()
    node?.port.close()
  }
}
