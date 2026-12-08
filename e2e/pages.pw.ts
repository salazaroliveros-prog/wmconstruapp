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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/wmconstruapp/)
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible()
})

test.describe('Módulos cargan tras iniciar sesión', () => {
  test.describe.configure({ retries: 2 })

  test('todos los módulos cargan tras iniciar sesión', async ({ page }) => {
  await page.goto('/')
  // Registrar la cuenta local antes de entrar.
  await page.getByRole('button', { name: /crea una cuenta/i }).click()
  await page.getByLabel(/Correo electrónico/i).fill('persona@example.com')
  await page.getByLabel(/Contraseña/i).fill('contraseña-valida')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()

  const nav = page.getByRole('navigation', { name: 'Navegación principal' })

  // Recorrer cada módulo del menú y validar que su vista abre con su título y estado vacío
  const count = await nav.getByRole('link').count()
  for (let i = 0; i < count; i++) {
    // En móvil la navegación es un cajón: abrirlo antes de pulsar cada enlace.
    const toggle = page.locator('.nav-toggle')
    if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) !== 'true') {
      await toggle.click()
    }
    // Re-evaluar los enlaces en cada iteración: navegar entre módulos re-monta el DOM
    // y una lista capturada antes se vuelve stale (especialmente en móvil).
    const link = nav.getByRole('link').nth(i)
    const label = await link.textContent()
    if (!label || label === 'Cerrar Sesión') continue
    // force: true evita que las transiciones de hover del nav (transform)
    // marquen el elemento como "no estable" en headless móvil.
    await link.click({ force: true })
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText(/Datos locales activos|Datos por integrar/)).toBeVisible()
  }
})
})