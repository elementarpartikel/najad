// setInputFiles bypasses the modal. Wait for the asynchronous save and
// lock change before sending a file to the new, empty project.
export async function newProject(page) {
  for (const name of ['Arkiv', 'Nytt projekt', 'Skapa nytt'])
    await page.getByRole('button', { name, exact: true }).click()
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.locator('.track').first().waitFor({ state: 'detached' })
  await page.locator('.startSurface').waitFor()
}
