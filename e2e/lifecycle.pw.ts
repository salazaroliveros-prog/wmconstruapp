import { test, expect, type Page } from '@playwright/test'

/**
 * Pruebas E2E del ciclo de vida completo de un proyecto de construcción,
 * con datos reales ingresados desde la UI y persistencia local por usuario.
 *
 * Escenarios:
 *  1. Éxito: registro → proyecto → presupuesto → cotización aprobada →
 *     activación → ingresos/gastos → compras → personal → planillas → cierre.
 *  2. Riesgo: tareas atrasadas y stock bajo disparan alertas del dashboard.
 *  3. Borde: cotización rechazada y gasto que excede el presupuesto (ejecución 100%).
 */

const PASSWORD = 'clave-valida-123'

/** Selectores robustos: detecta si el control es <select> o <input>. */
async function setField(page: Page, label: string, value: string) {
  const el = page.locator('.module-form').getByLabel(label)
  const tag = await el.evaluate((node) => node.tagName)
  if (tag === 'SELECT') await el.selectOption(value)
  else await el.fill(value)
}

async function registerAndLogin(page: Page, email: string) {
  await page.goto('/')
  await page.getByRole('button', { name: /crea una cuenta/i }).click()
  await page.getByLabel(/Correo electrónico/i).fill(email)
  await page.getByLabel(/Contraseña/i).fill(PASSWORD)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.waitForLoadState("networkidle")
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/wmconstruapp/)
}

// Mapa label -> título del módulo (para esperar al contenido correcto y evitar
// carreras de navegación: el <h1> genérico existe en el módulo anterior y el
// siguiente, por lo que hay que esperar al título específico).
const MODULE_TITLES: Record<string, string> = {
  Inicio: 'Tablero de control',
  Proyectos: 'Proyectos y firmas',
  'Presupuestos APU': 'Presupuestos y APU',
  Cotizaciones: 'Cotizaciones',
  Cronograma: 'Cronograma e hitos',
  Maquinaria: 'Maquinaria',
  Personal: 'Personal y asistencia',
  Planillas: 'Planillas Guatemala',
  Gastos: 'Gastos y facturas',
  'Facturas FEL': 'Facturación FEL',
  Inventario: 'Inventario y compras',
  Reportes: 'Reportes y actas',
  'Asistente IA': 'Asistente técnico IA',
  Correo: 'Correo y avisos',
  Equipo: 'Equipo de la empresa',
  Configuración: 'Configuración',
}

async function goModule(page: Page, label: string) {
  // En móvil la navegación es un cajón: abrirlo antes de pulsar el enlace.
  const toggle = page.locator('.nav-toggle')
  if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click()
  }
  await page
    .getByRole('navigation', { name: 'Navegación principal' })
    .getByRole('link', { name: label, exact: true })
    .click()
  // Inicio renderiza el Dashboard (h1 "wmconstruapp" y .dashboard-grid).
  if (label === 'Inicio') {
    await page.waitForLoadState("networkidle")
  await expect(page.locator('.dashboard-grid')).toBeVisible()
    return
  }
  const title = MODULE_TITLES[label]
  if (title) {
    await page.waitForLoadState("networkidle")
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  } else {
    await page.waitForLoadState("networkidle")
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
  // El formulario del módulo destino debe estar presente antes de interactuar.
  await page.waitForLoadState("networkidle")
  await expect(page.locator('.module-page-header h1')).toBeVisible()
}

async function createRecord(
  page: Page,
  recordName: string,
  values: Record<string, string>,
  titleText: string,
) {
  for (const [label, value] of Object.entries(values)) {
    await setField(page, label, value)
  }
  await page.getByRole('button', { name: `Crear ${recordName}`, exact: true }).click()
  await page.waitForLoadState("networkidle")
  await expect(
    page.locator('.module-record', { hasText: titleText }).first(),
  ).toBeVisible()
}

async function editRecord(page: Page, titleText: string, changes: Record<string, string>) {
  const card = page.locator('.module-record', { hasText: titleText }).first()
  await card.getByRole('button', { name: 'Editar' }).click()
  for (const [label, value] of Object.entries(changes)) {
    await setField(page, label, value)
  }
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  await page.waitForLoadState("networkidle")
  await expect(card).toBeVisible()
}

test.describe('Ciclo de vida de proyecto', () => {
  test.describe.configure({ retries: 2 })
  test.setTimeout(120_000)

  test('escenario 1: flujo completo hasta la finalización', async ({ page }) => {
    await registerAndLogin(page, 'admin@constructora.com')

    // --- Configuración de la empresa ---
    await goModule(page, 'Configuración')
    await createRecord(
      page,
      'preferencia',
      {
        'Nombre comercial': 'Constructora GT',
        'Moneda de trabajo': 'GTQ',
        'Tipo de cambio': '1',
        'Teléfono de oficina': '2200-1000',
      },
      'Constructora GT',
    )

    // --- 1. Registrar el proyecto ---
    await goModule(page, 'Proyectos')
    await createRecord(
      page,
      'proyecto',
      {
        'Nombre del proyecto': 'Hospital Central',
        Código: 'HC-001',
        Cliente: 'Municipalidad',
        Ubicación: 'Zona 1',
        'Presupuesto (GTQ)': '250000',
        'Avance (%)': '0',
      },
      'Hospital Central',
    )
    // Notificación de creación
    await page.waitForLoadState("networkidle")
  await expect(page.locator('.toast', { hasText: 'proyecto creado' })).toBeVisible()

    // --- 2. Presupuestarlo (APU) ---
    await goModule(page, 'Presupuestos APU')
    await createRecord(
      page,
      'partida APU',
      { Proyecto: 'Hospital Central', Concepto: 'Cimentación', Unidad: 'm3', Cantidad: '100', 'Precio unitario (GTQ)': '500' },
      'Cimentación',
    )
    await createRecord(
      page,
      'partida APU',
      { Proyecto: 'Hospital Central', Concepto: 'Estructura', Unidad: 'm2', Cantidad: '200', 'Precio unitario (GTQ)': '800' },
      'Estructura',
    )

    // --- 3. Cotizarlo y aprobarlo ---
    await goModule(page, 'Cotizaciones')
    await createRecord(
      page,
      'cotización',
      { Cliente: 'Municipalidad', Proyecto: 'Hospital Central', 'Monto (GTQ)': '250000', Estado: 'Enviada' },
      'Municipalidad',
    )
    await editRecord(page, 'Municipalidad', { Estado: 'Aprobada' })

    // --- 4. Activarlo para ejecutar (avance + cronograma en curso) ---
    await goModule(page, 'Cronograma')
    await createRecord(
      page,
      'hito',
      { 'Tarea o hito': 'Movimiento de tierras', 'Fecha de inicio': '2026-01-05', 'Fecha límite': '2026-02-01', Estado: 'En curso' },
      'Movimiento de tierras',
    )
    await createRecord(
      page,
      'hito',
      { 'Tarea o hito': 'Cimentación', 'Fecha de inicio': '2026-02-02', 'Fecha límite': '2026-03-01', Estado: 'En curso' },
      'Cimentación',
    )
    await goModule(page, 'Proyectos')
    await editRecord(page, 'Hospital Central', { 'Avance (%)': '30' })

    // --- 5. Ingresos (FEL) y gastos ---
    await goModule(page, 'Gastos')
    await createRecord(
      page,
      'gasto',
      { 'Concepto del gasto': 'Compra de cemento', Proyecto: 'Hospital Central', Fecha: '2026-01-10', 'Monto (GTQ)': '50000', Estado: 'Aprobado' },
      'Compra de cemento',
    )
    await goModule(page, 'Facturas FEL')
    await createRecord(
      page,
      'borrador FEL',
      { 'Número de referencia': 'FEL-001', Cliente: 'Municipalidad', 'Fecha de emisión': '2026-01-15', 'Total (GTQ)': '120000', Estado: 'Borrador' },
      'FEL-001',
    )

    // --- 6. Compras / inventario ---
    await goModule(page, 'Inventario')
    await createRecord(
      page,
      'artículo',
      { 'Artículo o material': 'Cemento gris', 'Código interno': 'CEM-01', Bodega: 'Bodega Central', Existencias: '500', 'Existencia mínima': '100', Unidad: 'Sacos' },
      'Cemento gris',
    )

    // --- 7. Contratación de personal ---
    await goModule(page, 'Personal')
    await createRecord(
      page,
      'persona',
      { Nombre: 'Juan Pérez', 'Puesto o cuadrilla': 'Maestro de obra', Proyecto: 'Hospital Central', 'Correo de contacto': 'juan@obra.com', Estado: 'Activo' },
      'Juan Pérez',
    )

    // --- 8. Pago de planillas ---
    await goModule(page, 'Planillas')
    await createRecord(
      page,
      'registro de planilla',
      { 'Persona o cuadrilla': 'Juan Pérez', Periodo: '2026-01', 'Monto bruto (GTQ)': '8000', 'Deducciones (GTQ)': '800', Estado: 'Pagada' },
      'Juan Pérez',
    )

    // --- 9. Finalización (tareas completas, avance 100%, acta cerrada) ---
    await goModule(page, 'Cronograma')
    await editRecord(page, 'Movimiento de tierras', { Estado: 'Completado' })
    await editRecord(page, 'Cimentación', { Estado: 'Completado' })
    await goModule(page, 'Proyectos')
    await editRecord(page, 'Hospital Central', { 'Avance (%)': '100' })
    await goModule(page, 'Reportes')
    await createRecord(
      page,
      'reporte',
      { 'Título del reporte': 'Acta de cierre', Proyecto: 'Hospital Central', Periodo: '2026-03', Estado: 'Cerrado' },
      'Acta de cierre',
    )

    // --- Verificación consolidada en el dashboard ---
    await goModule(page, 'Inicio')
    await page.waitForLoadState("networkidle")
  await expect(page.locator('.metric-card-primary .metric-value')).toHaveText('1')
    // Avance general 100%
    await page.waitForLoadState("networkidle")
  await expect(page.locator('.chart-summary strong')).toHaveText('100%')
    // Embudo: 1 aprobada
    const pipeline = page.locator('.pipeline-card')
    await page.waitForLoadState("networkidle")
  await expect(pipeline.locator('.pipeline-stats > div', { hasText: 'Aprobadas' }).locator('strong')).toHaveText('1')
    // Personal en operación
    await page.waitForLoadState("networkidle")
  await expect(page.getByText(/1 personas en operación/)).toBeVisible()
    // Sin atrasos (tareas completadas)
    const alerts = page.locator('.alerts-card')
    await page.waitForLoadState("networkidle")
  await expect(alerts.locator('li', { hasText: 'Tareas atrasadas' })).toHaveClass(/alert-ok/)
  })

  test('escenario 2: atrasos y stock bajo disparan alertas', async ({ page }) => {
    await registerAndLogin(page, 'riesgo@constructora.com')

    await goModule(page, 'Proyectos')
    await createRecord(
      page,
      'proyecto',
      { 'Nombre del proyecto': 'Edificio Norte', Código: 'EN-002', Cliente: 'Privado', Ubicación: 'Zona 4', 'Presupuesto (GTQ)': '100000', 'Avance (%)': '10' },
      'Edificio Norte',
    )

    // Tarea con fecha límite pasada y estado pendiente -> atrasada
    await goModule(page, 'Cronograma')
    await createRecord(
      page,
      'hito',
      { 'Tarea o hito': 'Excavación', 'Fecha de inicio': '2020-01-01', 'Fecha límite': '2020-02-01', Estado: 'Pendiente' },
      'Excavación',
    )

    // Artículo por debajo del mínimo -> stock bajo
    await goModule(page, 'Inventario')
    await createRecord(
      page,
      'artículo',
      { 'Artículo o material': 'Varilla corrugada', 'Código interno': 'VAR-01', Bodega: 'Bodega Norte', Existencias: '5', 'Existencia mínima': '20', Unidad: 'Unidades' },
      'Varilla corrugada',
    )

    await goModule(page, 'Inicio')
    const alerts = page.locator('.alerts-card')
    await page.waitForLoadState("networkidle")
  await expect(alerts.locator('li', { hasText: 'Tareas atrasadas' })).toHaveClass(/alert-warning/)
    await page.waitForLoadState("networkidle")
  await expect(alerts.locator('li', { hasText: 'Tareas atrasadas' }).locator('strong')).toHaveText('1')
    await page.waitForLoadState("networkidle")
  await expect(alerts.locator('li', { hasText: 'Artículos bajo mínimo' })).toHaveClass(/alert-warning/)
    await page.waitForLoadState("networkidle")
  await expect(alerts.locator('li', { hasText: 'Artículos bajo mínimo' }).locator('strong')).toHaveText('1')
  })

  test('escenario 3: cotización rechazada y gasto que excede el presupuesto', async ({ page }) => {
    await registerAndLogin(page, 'borde@constructora.com')

    await goModule(page, 'Proyectos')
    await createRecord(
      page,
      'proyecto',
      { 'Nombre del proyecto': 'Remodelación Sur', Código: 'RS-003', Cliente: 'Condominio', Ubicación: 'Zona 5', 'Presupuesto (GTQ)': '10000', 'Avance (%)': '0' },
      'Remodelación Sur',
    )

    await goModule(page, 'Cotizaciones')
    await createRecord(
      page,
      'cotización',
      { Cliente: 'Condominio', Proyecto: 'Remodelación Sur', 'Monto (GTQ)': '50000', Estado: 'Rechazada' },
      'Condominio',
    )

    // Gasto mayor al presupuesto -> ejecución tope 100%, disponible 0
    await goModule(page, 'Gastos')
    await createRecord(
      page,
      'gasto',
      { 'Concepto del gasto': 'Imprevisto estructural', Proyecto: 'Remodelación Sur', Fecha: '2026-01-20', 'Monto (GTQ)': '20000', Estado: 'Aprobado' },
      'Imprevisto estructural',
    )

    await goModule(page, 'Inicio')
    // Ejecución capada al 100%
    await page.waitForLoadState("networkidle")
  await expect(page.locator('.donut strong')).toHaveText('100%')
    // Disponible = 0
    const budgetCard = page.locator('.budget-card')
    await page.waitForLoadState("networkidle")
  await expect(budgetCard.locator('.budget-legend > div', { hasText: 'Disponible' }).locator('strong')).toHaveText(/Q\s*0/)
    // Embudo: 0 aprobadas, 0 en trámite (rechazada no cuenta)
    const pipeline = page.locator('.pipeline-card')
    await page.waitForLoadState("networkidle")
  await expect(pipeline.locator('.pipeline-stats > div', { hasText: 'Aprobadas' }).locator('strong')).toHaveText('0')
    await page.waitForLoadState("networkidle")
  await expect(pipeline.locator('.pipeline-stats > div', { hasText: 'En trámite' }).locator('strong')).toHaveText('0')
  })
})