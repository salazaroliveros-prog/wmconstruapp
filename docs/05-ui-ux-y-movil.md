# 05. UI/UX y Móvil (Android / iOS)

## 1. Identidad Visual

- **Nombre:** wmconstruapp — Constructora WM/M&S
- **Eslogan:** "CONSTRUYENDO EL FUTURO · GTQ"
- **Moneda base:** Quetzal Guatemalteco (GTQ, símbolo Q)
- **Logotipo:** Ubicado en `assets/logo/` — usado en encabezados, barras laterales, login y PDF/Excel

## 2. Paleta de Colores

| Rol | Variable CSS | Valor | Uso |
|-----|-------------|-------|-----|
| Fondo principal | `--color-bg-elevated` | `#f8fafc` | Fondos de página |
| Superficie elevada | `--glass-bg` | `#ffffff` | Tarjetas, paneles |
| Borde sutil | `--glass-border` | `#e2e8f0` | Bordes de componentes |
| Acento principal | `--color-accent` | `#0f766e` | Botones primarios, teal-700 |
| Acento suave | `--color-accent-soft` | `#ccfbf1` | Fondos de selección |
| Texto principal | `--color-text` | `#16202b` | Títulos, etiquetas |
| Texto secundario | `--color-text-muted` | `#5b6675` | Subtítulos, ayudas |
| Texto sutil | `--color-text-subtle` | `#94a3b8` | Placeholder, estados |
| Bordes de vidrio | `--color-border` | `#cbd5e1` | Bordes de tablas |
| Sombra suave | `--shadow-xs` | `0 1px 2px 0 rgb(0 0 0 / 0.05)` | Sombra de tarjetas |

## 3. Tipografía

- **Familia principal:** Inter (sans-serif)
- **Familia mono:** JetBrains Mono o Space Mono (para códigos y números tabulares)
- **Familia de títulos:** Plus Jakarta Sans
- **Alineación numérica:** `font-variant-numeric: tabular-nums` obligatoria en todas las tablas de montos, cantidades y fechas

## 4. Componentes Reutilizables

### DataTable
Tabla densa con ordenamiento, selección múltiple, encabezado sticky, densidad compacta/comfortable.

### CompactMetric
Tarjeta KPI con label, valor numérico (tabular-nums), icono y color de tendencia.

### AppShell
Shell responsive con:
- Sidebar de navegación en desktop
- Barra de navegación inferior fija en móvil (< 768px) con 5 accesos: Proyectos, Bodega, Asistencia, Gastos, Reportes
- Selector de proyecto activo
- Indicador de estado online/sincronización
- Botón de imprimir con membrete

### Logo
Componente del logotipo con tamaño configurable.

## 5. Estados y Feedback

| Estado | Clase CSS | Uso |
|--------|-----------|-----|
| Vacío | `data-table-empty` | Sin registros en tabla |
| Cargando | Spinner + texto | Datos en proceso |
| Error | `border-rose-500`, `text-rose-600` | Fallo de operación |
| Éxito | Notificación push | Operación completada |
| Sincronizado | Chip verde | Dato en Firestore |
| Pendiente | Chip amarillo | En cola offline |
| Error Sync | Chip rojo | Error de sincronización |

## 6. Responsive y Móvil

### Desktop (> 768px)
- Sidebar de navegación lateral
- Tablas anchas con scroll horizontal controlado
- Encabezados y columnas clave siempre visibles

### Móvil (< 768px)
- Barra de navegación inferior fija (`BottomNavigation`) con 5 accesos directos
- Tablas transformadas en tarjetas apiladas con resumen de KPIs
- Formularios de campo con inputs amplios y selectores buscables
- Operación offline con cola local y sincronización al recuperar red

## 7. Formularios de Campo

- Soporte offline con cola local (sync queue, max 5 reintentos, 30s entre reintentos)
- Indicador de estado: Sincronizado / Pendiente / Error
- Captura rápida: asistencia, foto/comprobante de compra, despacho a renglón

## 8. Impresión y PDF

- Membrete con logotipo, nombre de empresa, fecha de generación
- Tablas con `tabular-nums` para alineación de montos
- Bloque de firmas: ELABORÓ / RESIDENTE DE OBRA · REVISÓ / CONTROL PRESUPUESTAL · APROBÓ / GERENCIA GENERAL
- Exportación a PDF mediante "Guardar como PDF" del navegador
