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

  const email = page.getByLabel(/Correo electrónico/i)
  const password = page.getByLabel(/Contraseña/i)

  await expect(email).toBeVisible()
  // Verificar que el campo de correo tiene focus inicial (autofocus)
  await expect(email).toBeFocused()
  await expect(email).toHaveAttribute('autocomplete', 'username')
  await expect(password).toHaveAttribute('autocomplete', 'current-password')
})

test('login valida credenciales localmente y abre la app sin Firebase', async ({ page }) => {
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

  // Sin variables de Firebase configuradas no se contacta a Firebase.
  // Se registra una cuenta local (contraseña hasheada) y se abre la aplicación.
  await page.getByRole('button', { name: /crea una cuenta/i }).click()
  await page.getByLabel(/Correo electrónico/i).fill('persona@example.com')
  await page.getByLabel(/Contraseña/i).fill('contraseña-valida')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()

  expect(firebaseCalled).toBe(false)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Tablero de control/)
  // En móvil la navegación es diferente (bottom navigation), no verificar en móvil
  const viewport = page.viewportSize()
  if (viewport && viewport.width >= 768) {
    await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible()
  }
})

test.describe('Módulos cargan tras iniciar sesión', () => {
  test.describe.configure({ retries: 2 })

  test('todos los módulos cargan tras iniciar sesión', async ({ page }) => {
  await page.goto('/')
  await page.waitForLoadState("networkidle")
  // Registrar la cuenta local antes de entrar.
  const crearCuenta = page.getByRole('button', { name: /crea una cuenta/i })
  await crearCuenta.waitFor({ state: 'visible', timeout: 10000 })
  await crearCuenta.click()
  await page.getByLabel(/Correo electrónico/i).fill('persona@example.com')
  await page.getByLabel(/Contraseña/i).fill('contraseña-valida')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()

  const nav = page.getByRole('navigation', { name: 'Navegación principal' })
  const buttons = nav.getByRole('button')
  const count = await nav.getByRole('button').count()
  // Abrir el menú móvil una sola vez si es necesario (solo en pantallas estrechas).
  const vp = page.viewportSize()?.width ?? 1280
  const toggle = page.locator('.app-shell-menu-toggle')
  if (vp < 1024 && await toggle.isVisible() && (await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click()
  }
  for (let i = 0; i < count; i++) {
    const button = buttons.nth(i)
    const label = await button.textContent()
    if (!label || label === 'Salir' || label === '🎨 Apariencia') continue
    await button.click({ force: true })
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  }
})
})