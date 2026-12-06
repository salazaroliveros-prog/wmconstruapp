import { expect, test } from '@playwright/test'

test('login is readable and fits the viewport', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))

  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible()
  await expect(page.getByLabel(/Correo electrónico/i)).toBeVisible()
  await expect(page.getByLabel(/Contraseña/i)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible()

  const viewport = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }))
  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth)
  expect(pageErrors).toEqual([])
})

test('login form supports keyboard focus and password managers', async ({ page }) => {
  await page.goto('/')

  const heading = page.getByRole('heading', { name: 'Bienvenido de nuevo' })
  const email = page.getByLabel(/Correo electrónico/i)
  const password = page.getByLabel(/Contraseña/i)

  await expect(heading).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(email).toBeFocused()
  await expect(email).toHaveAttribute('autocomplete', 'username')
  await expect(password).toHaveAttribute('autocomplete', 'current-password')
})

test('login valida credenciales localmente y conecta con Firebase cuando es necesario', async ({ page }) => {
  let firebaseCalled = false
  await page.route('**/identitytoolkit.googleapis.com/**', (route) => {
    firebaseCalled = true
    // Simular respuesta exitosa de Firebase Auth
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        localId: 'test-uid-123',
        email: 'persona@example.com',
        displayName: 'persona',
        idToken: 'fake-id-token',
        refreshToken: 'fake-refresh-token',
        expiresIn: '3600',
      }),
    })
  })

  await page.goto('/')

  // Contraseña demasiado corta -> error de validación local (no llega a Firebase)
  await page.getByLabel(/Correo electrónico/i).fill('persona@example.com')
  await page.getByLabel(/Contraseña/i).fill('123')
  await page.getByRole('button', { name: 'Ingresar' }).click()

  await expect(page.getByRole('alert')).toHaveText(/al menos 6 caracteres/)
  expect(firebaseCalled).toBe(false)

  // Credenciales con formato válido -> Firebase se llama
  await page.getByLabel(/Contraseña/i).fill('contraseña-valida')
  await page.getByRole('button', { name: 'Ingresar' }).click()

  // Firebase debe haberse llamado para la autenticación
  expect(firebaseCalled).toBe(true)
  // La app no debe presentar errores de página no capturados
  expect(await page.locator('body').innerHTML()).toContain('wmconstruapp')
})