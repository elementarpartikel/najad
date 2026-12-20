import fs from 'node:fs'
const built = fs.statSync('dist/sw.js', { throwIfNoEntry: false })?.mtimeMs
if (!built || !fs.existsSync('dist/index.html')) process.exit(1)
for (const name of [
  'src',
  'public',
  'tools/assets.mjs',
  'tools/harmonyData.mjs',
  'tools/harmonyData.sha256',
  'tools/synthesize.mjs',
  'tools/worker.js',
  'tools/offline.mjs',
  'tools/sonic120.mjs',
  'index.html',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.js',
]) {
  const stat = fs.statSync(name, { throwIfNoEntry: false })
  if (!stat) continue
  if (stat.mtimeMs > built) process.exit(1)
  if (stat.isDirectory())
    for (const item of fs.readdirSync(name, { recursive: true }))
      if (fs.statSync(name + '/' + item).mtimeMs > built) process.exit(1)
}
