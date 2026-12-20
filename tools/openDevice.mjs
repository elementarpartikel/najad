// Old fixtures exercise the exact menu path in their saved release.
export async function openDevice(page, old = false) {
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await click('Arkiv')
  if (old) {
    await page.locator('.dropdown').getByText('Lärarverktyg').click()
    await click('Pilot')
  } else {
    await page.locator('.dropdown').getByText('Kontrollera enheten', { exact: true }).click()
  }
  await page.locator('.pilotPanel').waitFor()
}
