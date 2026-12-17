import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

// Use a separate test profile without access to the user's normal browser data.
const profile = mkdtempSync(join(tmpdir(), 'najad-test-'))
const url = 'http://127.0.0.1:4189/'
const server = await preview({ preview: { host: '127.0.0.1', port: 4189, strictPort: true } })
const launch = () => chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true })
const errors = []
try {
  let ctx = await launch()
  try {
    const app = ctx.pages()[0]
    app.on('pageerror', (err) => errors.push(err.message))
    await app.goto(url)
    await app.getByText('Redo offline').waitFor({ timeout: 60000 })
    await app.locator('.startSurface').waitFor()
    assert.equal(await app.locator('.clip').count(), 0)
    await app.getByRole('button', { name: 'Lägg till Boom Bap', exact: true }).click()
    await app.getByRole('button', { name: 'Byt projektnamn' }).click()
    await app.getByLabel('Värde').fill('Skolprojekt')
    await app.getByRole('button', { name: 'Spara', exact: true }).click()
    await app.getByText('Sparat lokalt').waitFor()
    const cdp = await ctx.newCDPSession(app)
    const result = await cdp.send('Page.getAppManifest')
    assert.equal(result.errors.length, 0)
    console.log('Manifest', result.url, await cdp.send('Page.getInstallabilityErrors'))
  } finally {
    await ctx.close()
    await server.close()
  }
  ctx = await launch()
  try {
    const app = ctx.pages()[0]
    await ctx.setOffline(true)
    app.on('pageerror', (err) => errors.push(err.message))
    await app.goto(url)
    await app.getByText('Skolprojekt').waitFor({ timeout: 8000 })
    await app.getByText('Redo offline').waitFor({ timeout: 8000 })
    assert.equal(await app.locator('.clip').count(), 1)
    assert.match(await app.locator('.clip').innerText(), /Boom Bap/)
    await app.getByRole('button', { name: 'Lägg till Night Drive', exact: true }).click()
    await app.getByRole('button', { name: 'Spela med Flygel', exact: true }).click()
    await app.getByRole('button', { name: 'Exempel', exact: true }).click()
    await app.getByRole('button', { name: 'Lägg till i låten', exact: true }).click()
    await app.getByRole('button', { name: 'Spela', exact: true }).click()
    await app.getByRole('button', { name: 'Pausa' }).waitFor({ timeout: 5000 })
    await app.waitForTimeout(500)
    assert.notEqual(await app.locator('.timer').textContent(), '00:00:00')
    console.log(
      'Projekt och uppspelning fungerar efter full Chrome-omstart med avstängd server och avstängt nätverk.',
    )
  } finally {
    await ctx.close()
  }
  assert.deepEqual(errors, [])
} finally {
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
