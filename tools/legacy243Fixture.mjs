// One second of synthetic, mono PCM. Both clips refer to the same recording.
const rate = 16000
export const audio = Buffer.alloc(44 + 2 * rate)
audio.write('RIFF')
audio.writeUInt32LE(audio.length - 8, 4)
audio.write('WAVEfmt ', 8)
audio.writeUInt32LE(16, 16)
audio.writeUInt16LE(1, 20)
audio.writeUInt16LE(1, 22)
audio.writeUInt32LE(rate, 24)
audio.writeUInt32LE(rate * 2, 28)
audio.writeUInt16LE(2, 32)
audio.writeUInt16LE(16, 34)
audio.write('data', 36)
audio.writeUInt32LE(rate * 2, 40)
for (let i = 0; i < rate; i++) audio.writeInt16LE(8000 * Math.sin((440 * Math.PI * i) / rate), 44 + 2 * i)

export function fixture() {
  const file = 'user-00000000-0000-0000-0000-000000000243'
  const sound = { name: 'Röst', category: 'Tagning', kind: 5, file, seconds: 1 }
  const mix = { db: -6, fadeIn: 0.1, fadeOut: 0.2, left: 0.05 }
  const clips = [
    { id: 'a', start: 0, len: 1, offset: 0, sound, comp: 'sång' },
    { id: 'b', start: 1, len: 1, offset: 1, sound, comp: 'sång', mix, takeLead: 0.01 },
  ]
  const track = { id: 't', name: 'Sång', kind: 5, volume: 0.8, pan: 0, mute: false, solo: false, clips }
  return {
    appVersion: '0.18.3',
    song: { version: 1, title: 'Två delar', bpm: 120, master: 0.8, tracks: [track] },
    index: [[file, audio.length, 'audio/wav']],
  }
}

export function encode(header) {
  const data = Buffer.from(JSON.stringify(header))
  const intro = Buffer.from('NAJ1....')
  intro.writeUInt32LE(data.length, 4)
  return Buffer.concat([intro, data, audio])
}

export function decode(bytes) {
  const end = 8 + bytes.readUInt32LE(4)
  return { header: JSON.parse(bytes.subarray(8, end)), sound: bytes.subarray(end) }
}
