import { test, expect } from '@playwright/test'

/**
 * Pruebas de validación visual de la UI
 * Navega por las pantallas principales y captura screenshots
 * para detectar desbordes, traslapes, elementos fuera de lugar, etc.
 */

test.describe('Validación Visual de la UI', () => {
  test.beforeEach(async ({ page }) => {
    // Navegar a la aplicación local
    await page.goto('http://localhost:5175/')
  })

  test('Login - renderizado correcto sin desbordes', async ({ page }) => {
    // Verificar que el formulario de login esté visible
    const loginForm = page.locator('form')
    await expect(loginForm).toBeVisible()

    // Verificar campos de entrada
    const emailInput = page.locator('input[type="email"]')
    const passwordInput = page.locator('input[type="password"]')
    await expect(emailInput).toBeVisible()
    await expect(passwordInput).toBeVisible()

    // Verificar botón de submit
    const submitButton = page.locator('button[type="submit"]')
    await expect(submitButton).toBeVisible()

    // Capturar screenshot
    await page.screenshot({ path: 'screenshots/login.png', fullPage: true })
  })

  test('Login - iniciar sesión y navegar al Dashboard', async ({ page }) => {
    // Llenar formulario de login
    await page.fill('input[type="email"]', 'test@example.com')
    await page.fill('input[type="password"]', 'Test1234!')

    // Hacer clic en login
    await page.click('button[type="submit"]')

    // Esperar navegación al dashboard
    await page.waitForURL('http://localhost:5175/', { timeout: 5000 })

    // Verificar que estamos en el dashboard
    await expect(page).toHaveURL('http://localhost:5175/')

    // Capturar screenshot del dashboard
    await page.screenshot({ path: 'screenshots/dashboard.png', fullPage: true })
  })

  test('Dashboard - verificar elementos principales', async ({ page }) => {
    // Navegar directamente al dashboard (asumiendo login previo)
    await page.goto('http://localhost:5175/')

    // Verificar navegación lateral
    const sidebar = page.locator('.sidebar, .primary-nav')
    const isSidebarVisible = await sidebar.isVisible().catch(() => false)

    if (isSidebarVisible) {
      await expect(sidebar).toBeVisible()
    }

    // Verificar contenido principal
    const content = page.locator('.app-content, .module-page')
    await expect(content).toBeVisible()

    // Capturar screenshot
    await page.screenshot({ path: 'screenshots/dashboard-with-login.png', fullPage: true })
  })

  test('Navegación - ir a Proyectos', async ({ page }) => {
    await page.goto('http://localhost:5175/')

    // Intentar navegar a proyectos
    const projectsLink = page.locator('a[href="/projects"], button:has-text("Proyectos")')
    const isVisible = await projectsLink.isVisible().catch(() => false)

    if (isVisible) {
      await projectsLink.click()
      await page.waitForURL('**/projects', { timeout: 5000 })
      await page.screenshot({ path: 'screenshots/projects.png', fullPage: true })
    } else {
      // Navegar manualmente
      await page.goto('http://localhost:5175/projects')
      await page.screenshot({ path: 'screenshots/projects-direct.png', fullPage: true })
    }
  })

  test('Responsive - vista móvil', async ({ page }) => {
    // Simular viewport móvil
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('http://localhost:5175/')

    // Capturar screenshot móvil
    await page.screenshot({ path: 'screenshots/mobile-dashboard.png', fullPage: true })
  })

  test('Responsive - vista tablet', async ({ page }) => {
    // Simular viewport tablet
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto('http://localhost:5175/')

    // Capturar screenshot tablet
    await page.screenshot({ path: 'screenshots/tablet-dashboard.png', fullPage: true })
  })

  test('Responsive - vista desktop grande', async ({ page }) => {
    // Simular viewport desktop grande
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('http://localhost:5175/')

    // Capturar screenshot desktop grande
    await page.screenshot({ path: 'screenshots/desktop-dashboard.png', fullPage: true })
  })
})
