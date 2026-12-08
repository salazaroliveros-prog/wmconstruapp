/**
 * wmconstruapp - Script de datos de prueba (seed)
 *
 * Crea varios proyectos en diferentes etapas del ciclo de vida de construcción
 * con datos realistas en GTQ (Quetzales Guatemaltecos) y fechas de 2026.
 *
 * Los datos se escriben en localStorage usando las mismas claves que la app:
 *   wmconstruapp:firestore:v1:<uid>:<moduleId>
 *
 * USO EN NAVEGADOR:
 *   1. Abre la app en el navegador
 *   2. Abre DevTools > Console
 *   3. Pega todo el contenido de este archivo y presiona Enter
 *   4. Refresca la página y navega a los módulos para ver los datos
 *
 * USO EN NODE:
 *   node scripts/seed-data.mjs   (requiere shim de localStorage)
 */

const UID = 'demo-usuario-001'
const NOW = new Date('2026-01-15T09:00:00.000Z')

const DEPARTMENTS = [
  'Guatemala', 'Alta Verapaz', 'Baja Verapaz', 'Chimaltenango',
  'Chiquimula', 'El Progreso', 'Escuintla', 'Huehuetenango',
  'Izabal', 'Jalapa', 'Jutiapa', 'Petén', 'Quetzaltenango',
  'Quiché', 'Retalhuleu', 'Sacatepéquez', 'San Marcos',
  'Santa Rosa', 'Sololá', 'Suchitepéquez', 'Totonicapán', 'Zacapa'
]

const nowISO = (d) => d.toISOString()

const record = (id, moduleId, fields) => ({
  id,
  createdAt: nowISO(NOW),
  updatedAt: nowISO(NOW),
  fields: { ...fields, ...(fields.status ? {} : { status: 'Local' }) },
})

const moduleKey = (moduleId) => `wmconstruapp:firestore:v1:${UID}:${moduleId}`

const writeModule = (moduleId, records) => {
  localStorage.setItem(moduleKey(moduleId), JSON.stringify(records))
  console.log(`[seed] ${moduleId}: ${records.length} registro(s)`)
}

/* ============================================================
   PROYECTOS
   ============================================================ */
const projects = [
  record('proj-001', 'projects', {
    name: 'Puente sobre Río Motagua - km 42',
    code: 'OB-2026-001',
    client: 'Ministerio de Comunicaciones',
    location: 'Ruta CA-9, km 42, El Progreso',
    budget: '2850000',
    progress: '45',
    stage: 'En ejecución',
    department: 'El Progreso',
    area: '1200',
    startDate: '2026-02-01',
    dueDate: '2026-11-30',
  }),
  record('proj-002', 'projects', {
    name: 'Colegio Público Aldea San José',
    code: 'OB-2026-002',
    client: 'Municipalidad de Chimaltenango',
    location: 'Aldea San José, Chimaltenango',
    budget: '1450000',
    progress: '85',
    stage: 'En ejecución',
    department: 'Chimaltenango',
    area: '650',
    startDate: '2026-01-10',
    dueDate: '2026-05-15',
  }),
  record('proj-003', 'projects', {
    name: 'Centro de Salud Comunitario Petén',
    code: 'OB-2026-003',
    client: 'MSPAS',
    location: 'Flores, Petén',
    budget: '980000',
    progress: '15',
    stage: 'Planificación',
    department: 'Petén',
    area: '320',
    startDate: '2026-06-01',
    dueDate: '2026-12-15',
  }),
  record('proj-004', 'projects', {
    name: 'Planta de Tratamiento de Aguas - Izabal',
    code: 'OB-2026-004',
    client: 'EMPAGUA',
    location: 'Puerto Barrios, Izabal',
    budget: '5200000',
    progress: '0',
    stage: 'Planificación',
    department: 'Izabal',
    area: '2500',
    startDate: '2026-08-01',
    dueDate: '2027-02-28',
  }),
  record('proj-005', 'projects', {
    name: 'Rehabilitación Escuela Urbana',
    code: 'OB-2026-005',
    client: 'Municipalidad de Quetzaltenango',
    location: 'Zona 3, Quetzaltenango',
    budget: '780000',
    progress: '100',
    stage: 'Finalizado',
    department: 'Quetzaltenango',
    area: '420',
    startDate: '2025-11-01',
    dueDate: '2026-03-31',
  }),
  record('proj-006', 'projects', {
    name: 'Puente Peatonal Zona 7',
    code: 'OB-2026-006',
    client: 'Municipalidad de Guatemala',
    location: 'Zona 7, Ciudad de Guatemala',
    budget: '650000',
    progress: '30',
    stage: 'Pausado',
    department: 'Guatemala',
    area: '180',
    startDate: '2026-03-01',
    dueDate: '2026-07-15',
  }),
]

/* ============================================================
   PRESUPUESTOS APU (budgets)
   ============================================================ */
const budgets = [
  // OB-2026-001 Puente Río Motagua
  record('bud-001', 'budgets', { project: 'Puente sobre Río Motagua - km 42', concept: 'Excavación manual suelo común', unit: 'm3', quantity: '1500', materialCostPerUnit: '0', laborCostPerUnit: '45', unitPrice: '45', wasteFactor: '5', status: 'Aprobado' }),
  record('bud-002', 'budgets', { project: 'Puente sobre Río Motagua - km 42', concept: 'Concreto f´c=250 kg/cm2', unit: 'm3', quantity: '850', materialCostPerUnit: '850', laborCostPerUnit: '320', unitPrice: '1170', wasteFactor: '3', status: 'Aprobado' }),
  record('bud-003', 'budgets', { project: 'Puente sobre Río Motagua - km 42', concept: 'Acero de refuerzo ASTM A615', unit: 'kg', quantity: '42000', materialCostPerUnit: '14', laborCostPerUnit: '5', unitPrice: '19', wasteFactor: '2', status: 'Aprobado' }),
  record('bud-004', 'budgets', { project: 'Puente sobre Río Motagua - km 42', concept: 'Encofrado metálico losa', unit: 'm2', quantity: '1200', materialCostPerUnit: '95', laborCostPerUnit: '65', unitPrice: '160', wasteFactor: '4', status: 'Ejecutado' }),
  record('bud-005', 'budgets', { project: 'Puente sobre Río Motagua - km 42', concept: 'Barandal de seguridad metálico', unit: 'ml', quantity: '210', materialCostPerUnit: '280', laborCostPerUnit: '95', unitPrice: '375', wasteFactor: '2', status: 'Borrador' }),

  // OB-2026-002 Colegio San José
  record('bud-006', 'budgets', { project: 'Colegio Público Aldea San José', concept: 'Cimentación corrida concreto f´c=200', unit: 'm3', quantity: '180', materialCostPerUnit: '780', laborCostPerUnit: '300', unitPrice: '1080', wasteFactor: '3', status: 'Aprobado' }),
  record('bud-007', 'budgets', { project: 'Colegio Público Aldea San José', concept: 'Block de concreto 15 cm', unit: 'pza', quantity: '8500', materialCostPerUnit: '18', laborCostPerUnit: '12', unitPrice: '30', wasteFactor: '5', status: 'Aprobado' }),
  record('bud-008', 'budgets', { project: 'Colegio Público Aldea San José', concept: 'Mampostería de block', unit: 'm2', quantity: '620', materialCostPerUnit: '85', laborCostPerUnit: '55', unitPrice: '140', wasteFactor: '4', status: 'Aprobado' }),
  record('bud-009', 'budgets', { project: 'Colegio Público Aldea San José', concept: 'Piso de concreto alisado', unit: 'm2', quantity: '650', materialCostPerUnit: '65', laborCostPerUnit: '45', unitPrice: '110', wasteFactor: '3', status: 'Ejecutado' }),
  record('bud-010', 'budgets', { project: 'Colegio Público Aldea San José', concept: 'Pintura externa acrílica', unit: 'm2', quantity: '900', materialCostPerUnit: '25', laborCostPerUnit: '18', unitPrice: '43', wasteFactor: '2', status: 'Borrador' }),

  // OB-2026-003 Centro Salud Petén
  record('bud-011', 'budgets', { project: 'Centro de Salud Comunitario Petén', concept: 'Limpieza y desbroce de terreno', unit: 'm2', quantity: '2500', materialCostPerUnit: '0', laborCostPerUnit: '8', unitPrice: '8', wasteFactor: '0', status: 'Borrador' }),
  record('bud-012', 'budgets', { project: 'Centro de Salud Comunitario Petén', concept: 'Cimentación aislada concreto', unit: 'm3', quantity: '95', materialCostPerUnit: '820', laborCostPerUnit: '310', unitPrice: '1130', wasteFactor: '3', status: 'Borrador' }),

  // OB-2026-004 Planta Izabal (sin partidas aún - planificación pura)
  // OB-2026-005 Escuela Urbana (Finalizado - partidas ejecutadas)
  record('bud-013', 'budgets', { project: 'Rehabilitación Escuela Urbana', concept: 'Demolición de acabados existentes', unit: 'm2', quantity: '420', materialCostPerUnit: '0', laborCostPerUnit: '35', unitPrice: '35', wasteFactor: '0', status: 'Ejecutado' }),
  record('bud-014', 'budgets', { project: 'Rehabilitación Escuela Urbana', concept: 'Instalación eléctrica completa', unit: 'm2', quantity: '420', materialCostPerUnit: '120', laborCostPerUnit: '85', unitPrice: '205', wasteFactor: '5', status: 'Ejecutado' }),
  record('bud-015', 'budgets', { project: 'Rehabilitación Escuela Urbana', concept: 'Pintura interna y externa', unit: 'm2', quantity: '1200', materialCostPerUnit: '28', laborCostPerUnit: '22', unitPrice: '50', wasteFactor: '3', status: 'Ejecutado' }),

  // OB-2026-006 Puente Peatonal (Pausado)
  record('bud-016', 'budgets', { project: 'Puente Peatonal Zona 7', concept: 'Estructura metálica suport', unit: 'kg', quantity: '8500', materialCostPerUnit: '28', laborCostPerUnit: '15', unitPrice: '43', wasteFactor: '3', status: 'Aprobado' }),
  record('bud-017', 'budgets', { project: 'Puente Peatonal Zona 7', concept: 'Escalones de concreto antideslizante', unit: 'pza', quantity: '48', materialCostPerUnit: '180', laborCostPerUnit: '95', unitPrice: '275', wasteFactor: '4', status: 'Borrador' }),
]

/* ============================================================
   GASTOS (expenses)
   ============================================================ */
const expenses = [
  record('exp-001', 'expenses', { concept: 'Compra de cemento Portland tipo I', project: 'Puente sobre Río Motagua - km 42', date: '2026-02-20', amount: '125000', status: 'Aprobado' }),
  record('exp-002', 'expenses', { concept: 'Alquiler de bomba de concreto', project: 'Puente sobre Río Motagua - km 42', date: '2026-03-10', amount: '38000', status: 'Aprobado' }),
  record('exp-003', 'expenses', { concept: 'Combustible maquinaria enero', project: 'Puente sobre Río Motagua - km 42', date: '2026-01-31', amount: '62000', status: 'Aprobado' }),
  record('exp-004', 'expenses', { concept: 'Compra de block de concreto', project: 'Colegio Público Aldea San José', date: '2026-01-25', amount: '85000', status: 'Aprobado' }),
  record('exp-005', 'expenses', { concept: 'Transporte de materiales', project: 'Colegio Público Aldea San José', date: '2026-02-05', amount: '24000', status: 'Aprobado' }),
  record('exp-006', 'expenses', { concept: 'Honorarios topógrafo', project: 'Centro de Salud Comunitario Petén', date: '2026-02-15', amount: '15000', status: 'Pendiente' }),
  record('exp-007', 'expenses', { concept: 'Estudio de suelos', project: 'Planta de Tratamiento de Aguas - Izabal', date: '2026-03-01', amount: '45000', status: 'Pendiente' }),
  record('exp-008', 'expenses', { concept: 'Iluminación de emergencia', project: 'Rehabilitación Escuela Urbana', date: '2026-02-10', amount: '18000', status: 'Aprobado' }),
  record('exp-009', 'expenses', { concept: 'Cerramiento perimetral temporal', project: 'Puente Peatonal Zona 7', date: '2026-03-15', amount: '32000', status: 'Pendiente' }),
  record('exp-010', 'expenses', { concept: 'Seguro de obra anual', project: 'Puente sobre Río Motagua - km 42', date: '2026-02-01', amount: '85000', status: 'Aprobado' }),
]

/* ============================================================
   CRONOGRAMA (schedule)
   ============================================================ */
const schedule = [
  record('sch-001', 'schedule', { task: 'Topografía y nivelación', startDate: '2026-02-01', dueDate: '2026-02-10', status: 'Completado' }),
  record('sch-002', 'schedule', { task: 'Excavación de cimentación', startDate: '2026-02-11', dueDate: '2026-03-05', status: 'Completado' }),
  record('sch-003', 'schedule', { task: 'Vaciado de concreto f´c=250', startDate: '2026-03-06', dueDate: '2026-04-20', status: 'Completado' }),
  record('sch-004', 'schedule', { task: 'Montaje de acero de refuerzo', startDate: '2026-04-21', dueDate: '2026-05-30', status: 'En curso' }),
  record('sch-005', 'schedule', { task: 'Construcción de estribos', startDate: '2026-06-01', dueDate: '2026-08-15', status: 'Pendiente' }),
  record('sch-006', 'schedule', { task: 'Instalación de barandales', startDate: '2026-08-16', dueDate: '2026-09-30', status: 'Pendiente' }),
  record('sch-007', 'schedule', { task: 'Pruebas de carga estructural', startDate: '2026-10-01', dueDate: '2026-10-15', status: 'Pendiente' }),
  record('sch-008', 'schedule', { task: 'Entrega final', startDate: '2026-11-25', dueDate: '2026-11-30', status: 'Pendiente' }),

  record('sch-009', 'schedule', { task: 'Cimentación del colegio', startDate: '2026-01-12', dueDate: '2026-02-15', status: 'Completado' }),
  record('sch-010', 'schedule', { task: 'Levantamiento de muros block', startDate: '2026-02-16', dueDate: '2026-03-30', status: 'Completado' }),
  record('sch-011', 'schedule', { task: 'Techos y cubierta', startDate: '2026-04-01', dueDate: '2026-04-25', status: 'En curso' }),
  record('sch-012', 'schedule', { task: 'Instalaciones sanitarias', startDate: '2026-05-01', dueDate: '2026-05-20', status: 'Pendiente' }),
  record('sch-013', 'schedule', { task: 'Acabados y pintura', startDate: '2026-05-21', dueDate: '2026-06-10', status: 'Pendiente' }),
  record('sch-014', 'schedule', { task: 'Recepción de obra', startDate: '2026-06-11', dueDate: '2026-06-15', status: 'Pendiente' }),

  record('sch-015', 'schedule', { task: 'Estudios de factibilidad', startDate: '2026-06-01', dueDate: '2026-06-30', status: 'Pendiente' }),
  record('sch-016', 'schedule', { task: 'Diseño estructural', startDate: '2026-07-01', dueDate: '2026-07-31', status: 'Pendiente' }),

  record('sch-017', 'schedule', { task: 'Licitación y adjudicación', startDate: '2026-08-01', dueDate: '2026-08-31', status: 'Pendiente' }),
  record('sch-018', 'schedule', { task: 'Movimiento de tierras', startDate: '2026-09-01', dueDate: '2026-09-30', status: 'Pendiente' }),

  record('sch-019', 'schedule', { task: 'Inspección final', startDate: '2026-03-25', dueDate: '2026-03-31', status: 'Completado' }),
  record('sch-020', 'schedule', { task: 'Entrega de llaves', startDate: '2026-04-01', dueDate: '2026-04-05', status: 'Completado' }),

  record('sch-021', 'schedule', { task: 'Cimentación del puente peatonal', startDate: '2026-03-02', dueDate: '2026-04-01', status: 'Completado' }),
  record('sch-022', 'schedule', { task: 'Montaje de estructura metálica', startDate: '2026-04-02', dueDate: '2026-05-15', status: 'Atrasado' }),
  record('sch-023', 'schedule', { task: 'Instalación de escalones', startDate: '2026-05-16', dueDate: '2026-06-15', status: 'Pendiente' }),
]

/* ============================================================
   INVENTARIO (inventory)
   ============================================================ */
const inventory = [
  record('inv-001', 'inventory', { name: 'Cemento Portland tipo I 50kg', sku: 'CEM-001', warehouse: 'Bodega Central', quantity: '840', minimum: '200', unit: 'bolsa' }),
  record('inv-002', 'inventory', { name: 'Arena fina para concreto', sku: 'SAN-001', warehouse: 'Bodega Central', quantity: '45', minimum: '20', unit: 'm3' }),
  record('inv-003', 'inventory', { name: 'Grava triturada 3/4 pulgada', sku: 'GRA-001', warehouse: 'Bodega Central', quantity: '62', minimum: '30', unit: 'm3' }),
  record('inv-004', 'inventory', { name: 'Block de concreto 15x20x40', sku: 'BLK-001', warehouse: 'Obra Colegio', quantity: '1200', minimum: '500', unit: 'pza' }),
  record('inv-005', 'inventory', { name: 'Acero corrugado 3/8 pulgada', sku: 'ACR-003', warehouse: 'Obra Puente', quantity: '1800', minimum: '1000', unit: 'kg' }),
  record('inv-006', 'inventory', { name: 'Alambre recocido 18', sku: 'ALM-001', warehouse: 'Obra Puente', quantity: '45', minimum: '10', unit: 'kg' }),
  record('inv-007', 'inventory', { name: 'Tablas de encofrado pino', sku: 'MAD-001', warehouse: 'Bodega Central', quantity: '240', minimum: '100', unit: 'pza' }),
  record('inv-008', 'inventory', { name: 'Clavos comunes 3 pulgadas', sku: 'CLA-003', warehouse: 'Bodega Central', quantity: '35', minimum: '15', unit: 'kg' }),
  record('inv-009', 'inventory', { name: 'Pintura acrílica blanca 20L', sku: 'PNT-001', warehouse: 'Obra Escuela', quantity: '18', minimum: '5', unit: 'balde' }),
  record('inv-010', 'inventory', { name: 'Brocha de pintura 4 pulgadas', sku: 'BRO-004', warehouse: 'Obra Escuela', quantity: '12', minimum: '5', unit: 'pza' }),
]

/* ============================================================
   PLANILLAS (payroll)
   ============================================================ */
const payroll = [
  record('pay-001', 'payroll', { employee: 'Carlos Méndez - Albañil oficial', period: '2026-02', gross: '3200', deductions: '320', status: 'Pagada', daysWorked: '22', daysAbsent: '0' }),
  record('pay-002', 'payroll', { employee: 'Ana López - Ayudante de obra', period: '2026-02', gross: '2400', deductions: '240', status: 'Pagada', daysWorked: '21', daysAbsent: '1' }),
  record('pay-003', 'payroll', { employee: 'Roberto Sánchez - Capataz', period: '2026-02', gross: '4500', deductions: '450', status: 'Pagada', daysWorked: '22', daysAbsent: '0' }),
  record('pay-004', 'payroll', { employee: 'Elena García - Topógrafa', period: '2026-03', gross: '5200', deductions: '520', status: 'Revisada', daysWorked: '15', daysAbsent: '0' }),
  record('pay-005', 'payroll', { employee: 'Mario Castro - Operador de maquinaria', period: '2026-03', gross: '3800', deductions: '380', status: 'Borrador', daysWorked: '18', daysAbsent: '2' }),
  record('pay-006', 'payroll', { employee: 'Lucía Fernández - Administrativa', period: '2026-03', gross: '3500', deductions: '350', status: 'Borrador', daysWorked: '20', daysAbsent: '0' }),
]

/* ============================================================
   FACTURAS FEL (invoices)
   ============================================================ */
const invoices = [
  record('invf-001', 'invoices', { number: 'FEL-2026-000123', client: 'Ferretería La Obra SA', issueDate: '2026-02-15', amount: '125000', status: 'Pendiente de proveedor' }),
  record('invf-002', 'invoices', { number: 'FEL-2026-000145', client: 'Concretos del Norte', issueDate: '2026-03-05', amount: '89000', status: 'Borrador' }),
  record('invf-003', 'invoices', { number: 'FEL-2026-000167', client: 'Tornillería Industrial', issueDate: '2026-03-12', amount: '15600', status: 'Pendiente de proveedor' }),
]

/* ============================================================
   COTIZACIONES (quotes)
   ============================================================ */
const quotes = [
  record('qt-001', 'quotes', { client: 'Promotora Los Árboles', project: 'Residencial Las Brisas', amount: '1850000', status: 'Enviada' }),
  record('qt-002', 'quotes', { client: 'Inversiones del Caribe', project: 'Hotel Boutique Río Dulce', amount: '4200000', status: 'Aprobada' }),
  record('qt-003', 'quotes', { client: 'Desarrollo Urbano Norte', project: 'Condominio Vista Hermosa', amount: '3100000', status: 'Rechazada' }),
]

/* ============================================================
   MAQUINARIA (machinery)
   ============================================================ */
const machinery = [
  record('mac-001', 'machinery', { name: 'Retroexcavadora CAT 320', identifier: 'REX-001', project: 'Puente sobre Río Motagua - km 42', hours: '340', status: 'En uso', hourlyCost: '280', fuelConsumption: '18', maintenanceSchedule: '2026-04-15' }),
  record('mac-002', 'machinery', { name: 'Camión volquete 10 m3', identifier: 'VOL-003', project: 'Colegio Público Aldea San José', hours: '180', status: 'Disponible', hourlyCost: '150', fuelConsumption: '22', maintenanceSchedule: '2026-05-01' }),
  record('mac-003', 'machinery', { name: 'Compactadora de suelo', identifier: 'CMP-002', project: 'Centro de Salud Comunitario Petén', hours: '45', status: 'Disponible', hourlyCost: '95', fuelConsumption: '8', maintenanceSchedule: '2026-06-01' }),
  record('mac-004', 'machinery', { name: 'Grúa torre 8 toneladas', identifier: 'GRU-001', project: 'Planta de Tratamiento de Aguas - Izabal', hours: '0', status: 'Mantenimiento', hourlyCost: '450', fuelConsumption: '35', maintenanceSchedule: '2026-03-20' }),
]

/* ============================================================
   PERSONAL (staff)
   ============================================================ */
const staff = [
  record('stf-001', 'staff', { name: 'Juan Pérez - Ingeniero Residente', position: 'Jefe de obra', project: 'Puente sobre Río Motagua - km 42', email: 'juan.perez@wmconstruapp.gt', status: 'Activo' }),
  record('stf-002', 'staff', { name: 'María González - Arquitecto', position: 'Supervisión técnica', project: 'Colegio Público Aldea San José', email: 'maria.gonzalez@wmconstruapp.gt', status: 'Activo' }),
  record('stf-003', 'staff', { name: 'Pedro Ramírez - Topógrafo', position: 'Topógrafo', project: 'Centro de Salud Comunitario Petén', email: 'pedro.ramirez@wmconstruapp.gt', status: 'Activo' }),
  record('stf-004', 'staff', { name: 'Sofia Morales - Contadora', position: 'Administrativo', project: '', email: 'sofia.morales@wmconstruapp.gt', status: 'Activo' }),
  record('stf-005', 'staff', { name: 'Diego Herrera - Operador', position: 'Maquinaria pesada', project: 'Puente sobre Río Motagua - km 42', email: 'diego.herrera@wmconstruapp.gt', status: 'Ausente' }),
]

/* ============================================================
   REPORTES (reports)
   ============================================================ */
const reports = [
  record('rpt-001', 'reports', { title: 'Informe de avance mensual - Febrero 2026', project: 'Puente sobre Río Motagua - km 42', period: '2026-02', status: 'Revisado' }),
  record('rpt-002', 'reports', { title: 'Informe de avance mensual - Marzo 2026', project: 'Puente sobre Río Motagua - km 42', period: '2026-03', status: 'Borrador' }),
  record('rpt-003', 'reports', { title: 'Informe de ejecución presupuesto', project: 'Colegio Público Aldea San José', period: '2026-03', status: 'Revisado' }),
  record('rpt-004', 'reports', { title: 'Visita de inspección técnica', project: 'Centro de Salud Comunitario Petén', period: '2026-02', status: 'Cerrado' }),
]

/* ============================================================
   EJECUTAR ESCRITURA
   ============================================================ */
writeModule('projects', projects)
writeModule('budgets', budgets)
writeModule('expenses', expenses)
writeModule('schedule', schedule)
writeModule('inventory', inventory)
writeModule('payroll', payroll)
writeModule('invoices', invoices)
writeModule('quotes', quotes)
writeModule('machinery', machinery)
writeModule('staff', staff)
writeModule('reports', reports)

const total = projects.length + budgets.length + expenses.length + schedule.length + inventory.length + payroll.length + invoices.length + quotes.length + machinery.length + staff.length + reports.length
console.log(`\n[seed] Completado: ${total} registros en ${projects.length} proyectos`)
console.log('[seed] Refresca la página para ver los datos en los módulos.')
console.log('[seed] UID usado:', UID)
