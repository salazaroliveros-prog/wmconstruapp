import { DEPARTMENT_NAMES } from '../domain/departments'

/** Icono representativo por módulo (usado en tarjetas, vistas vacías, encabezados). */
export const MODULE_ICONS: Record<string, string> = {
  projects: '🏗️',
  budgets: '📊',
  quotes: '📋',
  schedule: '📅',
  machinery: '🚜',
  staff: '👷',
  payroll: '💵',
  expenses: '💸',
  invoices: '🧾',
  inventory: '📦',
  reports: '📄',
  ai: '🤖',
  gmail: '📧',
  team: '👥',
  settings: '⚙️',
  dashboard: '🏠',
}

/** Icono por tipo de campo de formulario (usado en encabezados de tabla, etiquetas). */
export const FIELD_ICONS: Record<string, string> = {
  text: '📝',
  email: '📧',
  number: '🔢',
  date: '📅',
  select: '📋',
  textarea: '📄',
}

export interface AppModule {
  id: string
  path: string
  label: string
  title: string
  description: string
  group: 'Gestión' | 'Operaciones' | 'Administración'
  capabilities: string[]
  emptyTitle: string
  emptyDescription: string
  /** Indica si el módulo tiene formulario CRUD local (true) o es solo vista/integración (false). */
  hasLocalForm?: boolean
}

export interface ModuleField {
  key: string
  label: string
  type: 'text' | 'email' | 'number' | 'date' | 'select' | 'textarea'
  options?: string[]
  /** Por defecto true; false hace el campo opcional. */
  required?: boolean
  /** Valor mínimo para campos numéricos. */
  min?: number
  /** Valor máximo para campos numéricos. */
  max?: number
}

export interface ModuleForm {
  recordName: string
  titleField: string
  fields: ModuleField[]
}

export const appModules: AppModule[] = [
  {
    id: 'dashboard',
    path: '/',
    label: 'Inicio',
    title: 'Tablero de control',
    description: 'Resumen general de proyectos, avance físico y estado financiero.',
    group: 'Gestión',
    capabilities: ['Indicadores de obra', 'Avance físico y financiero', 'Hitos próximos'],
    emptyTitle: 'Aún no hay proyectos para resumir',
    emptyDescription: 'Cuando se conecten los proyectos, aquí aparecerán los indicadores consolidados.',
    hasLocalForm: false,
  },
  {
    id: 'projects',
    path: '/projects',
    label: 'Proyectos',
    title: 'Proyectos y firmas',
    description: 'Portafolio de obras con trazabilidad, responsables y avance.',
    group: 'Gestión',
    capabilities: ['Búsqueda por nombre, código y ubicación', 'Estado de cada obra', 'Firmas y trazabilidad'],
    emptyTitle: 'No hay proyectos en este espacio',
    emptyDescription: 'Los proyectos aparecerán aquí cuando se conecte el repositorio de datos de la empresa.',
    hasLocalForm: true,
  },
  {
    id: 'budgets',
    path: '/budgets',
    label: 'Presupuestos APU',
    title: 'Presupuestos y APU',
    description: 'Análisis de precios unitarios, partidas y ejecución presupuestaria.',
    group: 'Gestión',
    capabilities: ['Partidas y cantidades', 'Costos unitarios', 'Comparación aprobado vs. ejecutado'],
    emptyTitle: 'No hay presupuestos cargados',
    emptyDescription: 'Selecciona o crea un proyecto después de integrar el modelo de presupuestos.',
    hasLocalForm: true,
  },
  {
    id: 'quotes',
    path: '/quotes',
    label: 'Cotizaciones',
    title: 'Cotizaciones',
    description: 'Propuestas comerciales, costos y seguimiento de aprobación.',
    group: 'Gestión',
    capabilities: ['Cotizaciones por proyecto', 'Estados de aprobación', 'Comparación de ofertas'],
    emptyTitle: 'No hay cotizaciones registradas',
    emptyDescription: 'Las cotizaciones aparecerán aquí al conectar los datos comerciales.',
    hasLocalForm: true,
  },
  {
    id: 'schedule',
    path: '/schedule',
    label: 'Cronograma',
    title: 'Cronograma e hitos',
    description: 'Seguimiento de tareas, fechas clave y alertas de obra.',
    group: 'Operaciones',
    capabilities: ['Vista de cronograma', 'Hitos por proyecto', 'Recordatorios de tareas'],
    emptyTitle: 'No hay cronogramas disponibles',
    emptyDescription: 'Vincula un proyecto para consultar sus tareas e hitos.',
    hasLocalForm: true,
  },
  {
    id: 'machinery',
    path: '/machinery',
    label: 'Maquinaria',
    title: 'Maquinaria',
    description: 'Control de equipos, disponibilidad y registros de uso.',
    group: 'Operaciones',
    capabilities: ['Inventario de maquinaria', 'Estado y disponibilidad', 'Horómetros y uso'],
    emptyTitle: 'No hay maquinaria registrada',
    emptyDescription: 'La flota aparecerá aquí una vez integrado su modelo de datos.',
    hasLocalForm: true,
  },
  {
    id: 'staff',
    path: '/staff',
    label: 'Personal',
    title: 'Personal y asistencia',
    description: 'Cuadrillas, asistencia y asignación a proyectos.',
    group: 'Operaciones',
    capabilities: ['Directorio de personal', 'Asistencia por proyecto', 'Permisos según rol'],
    emptyTitle: 'No hay personal cargado',
    emptyDescription: 'Los registros se mostrarán al conectar el espacio de trabajo de la empresa.',
    hasLocalForm: true,
  },
  {
    id: 'payroll',
    path: '/payroll',
    label: 'Planillas',
    title: 'Planillas Guatemala',
    description: 'Estimaciones laborales y seguimiento de obligaciones IGSS.',
    group: 'Administración',
    capabilities: ['Estimación de planilla', 'Tarifas laborales', 'Resumen de asistencia'],
    emptyTitle: 'No hay datos para calcular planillas',
    emptyDescription: 'Conecta empleados, asistencia y tarifas para habilitar las estimaciones.',
    hasLocalForm: true,
  },
  {
    id: 'expenses',
    path: '/expenses',
    label: 'Gastos',
    title: 'Gastos y facturas',
    description: 'Registro de gastos, aprobaciones y ejecución por proyecto.',
    group: 'Administración',
    capabilities: ['Gastos por proyecto', 'Flujo de aprobación', 'Ejecución presupuestaria'],
    emptyTitle: 'No hay gastos registrados',
    emptyDescription: 'Los movimientos aparecerán aquí cuando el esquema de gastos esté conectado.',
    hasLocalForm: true,
  },
  {
    id: 'invoices',
    path: '/fel-invoices',
    label: 'Facturas FEL',
    title: 'Facturación FEL',
    description: 'Consulta y administración de documentos tributarios electrónicos.',
    group: 'Administración',
    capabilities: ['Listado de documentos', 'Emisión y consulta', 'Impresión de factura'],
    emptyTitle: 'No hay facturas FEL disponibles',
    emptyDescription: 'Los borradores se generan internamente; la emisión fiscal real no utiliza proveedores externos.',
    hasLocalForm: true,
  },
  {
    id: 'inventory',
    path: '/inventory',
    label: 'Inventario',
    title: 'Inventario y compras',
    description: 'Existencias, abastecimiento y movimientos de bodega por obra.',
    group: 'Operaciones',
    capabilities: ['Existencias por bodega', 'Proveedores y compras', 'Movimientos por proyecto'],
    emptyTitle: 'No hay artículos en inventario',
    emptyDescription: 'El inventario se habilitará al integrar el esquema de almacenes y compras.',
    hasLocalForm: true,
  },
  {
    id: 'reports',
    path: '/reports',
    label: 'Reportes',
    title: 'Reportes y actas',
    description: 'Informes ejecutivos y documentación de avance de obra.',
    group: 'Gestión',
    capabilities: ['Avance por proyecto', 'Resumen financiero', 'Visitas y documentación'],
    emptyTitle: 'No hay información suficiente para reportes',
    emptyDescription: 'Los reportes se generarán a partir de proyectos, gastos y avances conectados.',
    hasLocalForm: true,
  },
  {
    id: 'ai',
    path: '/ai',
    label: 'Asistente IA',
    title: 'Asistente técnico IA',
    description: 'Consultas de obra y apoyo técnico para presupuestos y normativa.',
    group: 'Operaciones',
    capabilities: ['Consultas técnicas', 'Contexto del proyecto activo', 'Referencias normativas'],
    emptyTitle: 'El asistente requiere configuración del servicio',
    emptyDescription: 'El asistente opera mediante respuestas locales basadas en los datos y reglas internas disponibles.',
    hasLocalForm: false,
  },
  {
    id: 'gmail',
    path: '/gmail',
    label: 'Correo',
    title: 'Correo y avisos',
    description: 'Comunicaciones del proyecto y notificaciones vinculadas.',
    group: 'Operaciones',
    capabilities: ['Autorización de Gmail', 'Avisos por proyecto', 'Bandeja de comunicaciones'],
    emptyTitle: 'Gmail no está autorizado',
    emptyDescription: 'Las comunicaciones se administran localmente; no se envían correos ni se requieren cuentas externas.',
    hasLocalForm: false,
  },
  {
    id: 'team',
    path: '/team',
    label: 'Equipo',
    title: 'Equipo de la empresa',
    description: 'Miembros, invitaciones y administración de accesos.',
    group: 'Administración',
    capabilities: ['Miembros de empresa', 'Invitaciones', 'Roles y permisos'],
    emptyTitle: 'No hay miembros adicionales',
    emptyDescription: 'La administración requiere integrar los espacios de trabajo y roles del origen.',
    hasLocalForm: false,
  },
  {
    id: 'settings',
    path: '/settings',
    label: 'Configuración',
    title: 'Configuración',
    description: 'Preferencias del espacio de operaciones y del perfil de empresa.',
    group: 'Administración',
    capabilities: ['Preferencias generales', 'Datos de empresa', 'Identidad visual'],
    emptyTitle: 'Configuración inicial',
    emptyDescription: 'Las preferencias se guardan internamente en este navegador y pueden exportarse sin servicios externos.',
    hasLocalForm: false,
  },
]

export const getModuleByPath = (path: string) =>
  appModules.find((module) => module.path === path) ?? appModules[0]

const text = (key: string, label: string): ModuleField => ({ key, label, type: 'text' })
const amount = (key: string, label: string): ModuleField => ({ key, label, type: 'number' })
const status = (options: string[]): ModuleField => ({ key: 'status', label: 'Estado', type: 'select', options })

export const moduleForms: Record<string, ModuleForm> = {
  projects: {
    recordName: 'proyecto',
    titleField: 'name',
    fields: [
      text('name', 'Nombre del proyecto'),
      text('code', 'Código'),
      text('client', 'Cliente'),
      text('location', 'Ubicación'),
      amount('budget', 'Presupuesto (GTQ)'),
      amount('progress', 'Avance (%)'),
      { key: 'stage', label: 'Etapa', type: 'select', options: ['Planificación', 'En ejecución', 'Pausado', 'Finalizado'], required: false },
      { key: 'department', label: 'Departamento', type: 'select', options: DEPARTMENT_NAMES, required: false },
      { key: 'area', label: 'Área (m2)', type: 'number', required: false },
      { key: 'startDate', label: 'Fecha de inicio', type: 'date', required: false },
      { key: 'dueDate', label: 'Fecha de entrega', type: 'date', required: false },
    ],
  },
  budgets: {
    recordName: 'partida APU',
    titleField: 'concept',
    fields: [text('project', 'Proyecto'), text('concept', 'Concepto'), text('unit', 'Unidad'), amount('quantity', 'Cantidad'), amount('materialCostPerUnit', 'Costo material/unid (GTQ)'), amount('laborCostPerUnit', 'Costo manoobra/unid (GTQ)'), amount('unitPrice', 'Precio unitario (GTQ)'), { key: 'wasteFactor', label: 'Factor desperdicio (%)', type: 'number', required: false, min: 0 }, status(['Borrador', 'Aprobado', 'Ejecutado'])],
  },
  quotes: {
    recordName: 'cotización',
    titleField: 'client',
    fields: [text('client', 'Cliente'), text('project', 'Proyecto'), amount('amount', 'Monto (GTQ)'), status(['Borrador', 'Enviada', 'Aprobada', 'Rechazada'])],
  },
  schedule: {
    recordName: 'hito',
    titleField: 'task',
    fields: [text('task', 'Tarea o hito'), { key: 'startDate', label: 'Fecha de inicio', type: 'date' }, { key: 'dueDate', label: 'Fecha límite', type: 'date' }, status(['Pendiente', 'En curso', 'Completado', 'Atrasado'])],
  },
  machinery: {
    recordName: 'equipo',
    titleField: 'name',
    fields: [text('name', 'Nombre del equipo'), text('identifier', 'Código o placa'), text('project', 'Proyecto asignado'), amount('hours', 'Horómetro'), status(['Disponible', 'En uso', 'Mantenimiento']), amount('hourlyCost', 'Costo hora (GTQ)'), amount('fuelConsumption', 'Consumo combustible'), text('maintenanceSchedule', 'Próximo mantenimiento')],
  },
  staff: {
    recordName: 'persona',
    titleField: 'name',
    fields: [text('name', 'Nombre'), text('position', 'Puesto o cuadrilla'), text('project', 'Proyecto'), { key: 'email', label: 'Correo de contacto', type: 'email' }, status(['Activo', 'Ausente', 'Inactivo'])],
  },
  payroll: {
    recordName: 'registro de planilla',
    titleField: 'employee',
    fields: [text('employee', 'Persona o cuadrilla'), text('period', 'Periodo'), amount('gross', 'Monto bruto (GTQ)'), amount('deductions', 'Deducciones (GTQ)'), status(['Borrador', 'Revisada', 'Pagada']), amount('daysWorked', 'Días trabajados'), amount('daysAbsent', 'Días ausentes')],
  },
  expenses: {
    recordName: 'gasto',
    titleField: 'concept',
    fields: [text('concept', 'Concepto del gasto'), text('project', 'Proyecto'), { key: 'date', label: 'Fecha', type: 'date' }, amount('amount', 'Monto (GTQ)'), status(['Pendiente', 'Aprobado', 'Rechazado'])],
  },
  invoices: {
    recordName: 'borrador FEL',
    titleField: 'number',
    fields: [text('number', 'Número de referencia'), text('client', 'Cliente'), { key: 'issueDate', label: 'Fecha de emisión', type: 'date' }, amount('amount', 'Total (GTQ)'), status(['Borrador', 'Pendiente de proveedor', 'Anulada'])],
  },
  inventory: {
    recordName: 'artículo',
    titleField: 'name',
    fields: [text('name', 'Artículo o material'), text('sku', 'Código interno'), text('warehouse', 'Bodega'), amount('quantity', 'Existencias'), amount('minimum', 'Existencia mínima'), text('unit', 'Unidad')],
  },
  reports: {
    recordName: 'reporte',
    titleField: 'title',
    fields: [text('title', 'Título del reporte'), text('project', 'Proyecto'), text('period', 'Periodo'), status(['Borrador', 'Revisado', 'Cerrado'])],
  },
  ai: {
    recordName: 'consulta técnica',
    titleField: 'question',
    fields: [{ key: 'question', label: 'Consulta técnica', type: 'textarea' }, text('project', 'Proyecto o contexto'), text('reference', 'Normativa o tema')],
  },
  gmail: {
    recordName: 'borrador de comunicación',
    titleField: 'subject',
    fields: [text('subject', 'Asunto'), text('project', 'Proyecto relacionado'), { key: 'recipient', label: 'Destinatario', type: 'email' }, { key: 'message', label: 'Mensaje', type: 'textarea' }],
  },
  team: {
    recordName: 'miembro pendiente',
    titleField: 'name',
    fields: [text('name', 'Nombre'), { key: 'email', label: 'Correo', type: 'email' }, { key: 'role', label: 'Rol sugerido', type: 'select', options: ['Administrador', 'Jefe de proyecto', 'Finanzas', 'Campo', 'Consulta'] }, status(['Invitación pendiente', 'Activo', 'Desactivado'])],
  },
  settings: {
    recordName: 'preferencia',
    titleField: 'company',
    fields: [text('company', 'Nombre comercial'), { key: 'currency', label: 'Moneda de trabajo', type: 'select', options: ['GTQ', 'USD'] }, amount('exchangeRate', 'Tipo de cambio'), text('phone', 'Teléfono de oficina')],
  },
}
