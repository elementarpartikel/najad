// A four-bar sketch for the home page. Nothing from the studio or its
// service worker is loaded here. Time is measured in sixteenth notes.
const $ = (id) => document.getElementById(id)
const colors = ['#68edd1', '#b4a1ff', '#ffbf80', '#ff89ac']
const notes = [
  [
    [0, 76, 3],
    [3, 79, 2],
    [6, 81, 4],
    [12, 76, 2],
    [14, 74, 2],
    [16, 72, 5],
    [22, 76, 2],
    [24, 79, 4],
    [30, 76, 2],
    [32, 74, 3],
    [35, 76, 2],
    [38, 79, 4],
    [44, 71, 2],
    [46, 72, 2],
    [48, 74, 4],
    [54, 71, 2],
    [56, 67, 6],
  ],
  [
    [57, 60, 64, 67],
    [53, 57, 60, 64],
    [48, 55, 59, 64],
    [55, 59, 62, 69],
  ].flatMap((chord, i) =>
    chord.flatMap((pitch) => [
      [16 * i, pitch, 9],
      [16 * i + 10, pitch, 5],
    ]),
  ),
  [33, 29, 36, 31].flatMap((pitch, i) => [
    [16 * i, pitch, 6],
    [16 * i + 6, pitch + 12, 2],
    [16 * i + 8, pitch, 5],
    [16 * i + 14, pitch + 7, 2],
  ]),
  [0, 16, 32, 48].flatMap((x, i) => [
    ...[0, 6, 8, ...(i % 2 ? [11] : [])].map((t) => [x + t, 0, 1]),
    ...[4, 12].map((t) => [x + t, 1, 1]),
    ...Array.from({ length: 8 }, (_, j) => [x + j * 2, 2, 1]),
  ]),
]
const svg = (contents, w = 640, h = 80) =>
  '<svg viewBox="0 0 ' +
  w +
  ' ' +
  h +
  '" preserveAspectRatio="none" aria-hidden="true">' +
  contents +
  '</svg>'
const box = (x, y, w, h, fill = 'currentColor', opacity = 1, r = 3) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  r +
  '" fill="' +
  fill +
  '" opacity="' +
  opacity +
  '"/>'
const series = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')
const mix = []
function lane(name, i) {
  const row = document.createElement('div')
  row.className = 'lane'
  const color = colors[i]
  row.style.setProperty('--color', color)
  const button = document.createElement('button')
  button.textContent = name
  button.setAttribute('aria-pressed', 'true')
  button.onclick = () => {
    const active = button.getAttribute('aria-pressed') !== 'true'
    button.setAttribute('aria-pressed', String(active))
    if (mix[i]) mix[i].gain.setTargetAtTime(active ? 1 : 0, ctx.currentTime, 0.008)
  }
  row.append(button)
  const tiles = series(
    4,
    (j) => box(j * 160 + 2, 1, 154, 78, color, 0.15, 6) + box(j * 160 + 2, 1, 154, 5, color, 0.88),
  )
  row.insertAdjacentHTML(
    'beforeend',
    svg(
      tiles +
        notes[i]
          .map(([x, p, len]) => {
            const height = i === 3 ? 10 : 6
            const y = i === 3 ? 58 - p * 21 : 68 - (p - [66, 47, 28][i]) * [3.5, 2.5, 2.9][i]
            return box(
              x * 10 + 5,
              y,
              Math.max(5, len * 10 - 5),
              height,
              color,
              i === 3 && p === 2 ? 0.65 : 1,
              2,
            )
          })
          .join(''),
    ),
  )
  $('tracks').append(row)
  return button
}
const buttons = ['Melodi', 'Piano', 'Bas', 'Trummor'].map(lane)
const cursor = document.createElement('div')
cursor.className = 'cursor'
$('tracks').append(cursor)
document.querySelector('.rhythm').innerHTML = svg(
  series(32, (i) =>
    box(
      30 + (i % 8) * 38,
      22 + Math.floor(i / 8) * 30,
      33,
      24,
      [0, 3, 7, 9, 13, 16, 18, 20, 22, 25, 30].includes(i) ? colors[Math.floor(i / 8)] : '#304355',
    ),
  ),
  360,
  160,
)
document.querySelector('.keys').innerHTML = svg(
  series(10, (i) => box(30 + i * 30, 32, 28, 96, [2, 4, 6].includes(i) ? colors[1] : '#dae6ed')) +
    [0, 1, 3, 4, 5, 7, 8].map((i) => box(48 + i * 30, 32, 20, 56, '#12202e')).join(''),
  360,
  160,
)
document.querySelector('.mix').innerHTML = svg(
  series(
    6,
    (i) =>
      box(48 + i * 52, 25, 4, 110, '#435466') +
      box(48 + i * 52, [47, 82, 61, 103, 42, 72][i], 4, 135 - [47, 82, 61, 103, 42, 72][i], colors[i % 4]) +
      box(35 + i * 52, [42, 77, 56, 98, 37, 67][i], 30, 13, colors[i % 4]),
  ),
  360,
  160,
)
let ctx,
  frame,
  endTimer,
  playing = false
const play = $('play')
const help = 'Tryck på spårnamnen för att tysta eller slå på ljudet.'
function stop() {
  playing = false
  cancelAnimationFrame(frame)
  clearTimeout(endTimer)
  if (ctx && ctx.state !== 'closed') void ctx.close()
  ctx = undefined
  noise = undefined
  mix.length = 0
  cursor.style.transform = ''
  $('meter').style.clipPath = ''
  $('clock').textContent = '00:00'
  play.textContent = 'Spela exempel'
  play.classList.remove('on')
}
function voice(i, t, p, len) {
  const envelope = ctx.createGain()
  const drum = i === 3
  const gain = [0.093, 0.038, 0.15, 0.22][i]
  const end = t + (drum ? [0.24, 0.13, 0.06][p] : len * 0.15 + 0.06)
  if (drum && p > 0) {
    // Broadband noise for snare and hi-hat.
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    src.buffer = noise
    filter.type = 'highpass'
    filter.frequency.value = p === 1 ? 1500 : 7000
    src.connect(filter).connect(envelope)
    src.start(t)
    src.stop(end)
  } else {
    const node = ctx.createOscillator()
    node.type = i === 0 ? 'triangle' : 'sine'
    node.frequency.setValueAtTime(drum ? 145 : 440 * 2 ** ((p - 69) / 12), t)
    if (drum) node.frequency.exponentialRampToValueAtTime(46, t + 0.09)
    node.connect(envelope)
    node.start(t)
    node.stop(end)
  }
  envelope.connect(mix[i])
  envelope.gain
    .setValueAtTime(0, t)
    .linearRampToValueAtTime(p === 2 ? gain * 0.3 : gain, t + 0.009)
    .exponentialRampToValueAtTime(0.0001, end)
}
let noise
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
play.onclick = async () => {
  if (playing) return stop()
  let ac
  try {
    ac = new AudioContext()
    ctx = ac
    playing = true
    $('hint').textContent = help
    play.textContent = 'Stoppa exempel'
    play.classList.add('on')
    await ac.resume()
    if (ac !== ctx) return
    noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.2), ac.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const start = ac.currentTime + 0.08
    buttons.forEach((b, i) => {
      const volume = ac.createGain()
      volume.gain.value = b.getAttribute('aria-pressed') === 'true' ? 1 : 0
      volume.connect(ac.destination)
      mix.push(volume)
      notes[i].forEach(([step, p, len]) => voice(i, start + step * 0.15, p, len))
    })
    // Animation frames stop in a background tab. Use a second, independent
    // end signal and ignore stale callbacks after a stop and restart.
    endTimer = setTimeout(() => {
      if (ac === ctx) stop()
    }, 9700)
    function tick() {
      if (ac !== ctx) return
      const seconds = Math.max(0, ac.currentTime - start)
      if (seconds >= 9.6) return stop()
      $('clock').textContent = '00:0' + Math.floor(seconds)
      if (!reduced.matches) {
        cursor.style.transform = 'translateX(' + (seconds / 9.6) * 100 + '%)'
        $('meter').style.clipPath =
          'inset(0 ' +
          (buttons.some((b) => b.getAttribute('aria-pressed') === 'true')
            ? 24 + (32 * (seconds % 0.3)) / 0.3
            : 100) +
          '% 0 0)'
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
  } catch {
    if (ac === ctx) {
      stop()
      $('hint').textContent = 'Kunde inte spela ljud. Kontrollera ljudbehörigheten i webbläsaren.'
    }
  }
}
if (window.AudioContext) {
  play.disabled = false
  $('hint').textContent = help
  document.querySelector('figure').hidden = false
}
addEventListener('pagehide', stop)
if (navigator.clipboard) {
  $('copy').hidden = false
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('url').href)
      $('status').textContent = 'Adressen kopierades.'
    } catch {
      $('status').textContent = 'Markera och kopiera länken manuellt.'
    }
  }
}
