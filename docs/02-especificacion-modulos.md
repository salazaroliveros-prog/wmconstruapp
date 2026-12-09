# 02. Especificación de Módulos

## 1. Proyectos y Clientes

### Propósito
Registro de expedientes de clientes y proyectos de construcción con trazabilidad completa.

### Campos Obligatorios
- `cliente_id`, `codigo_proyecto`, `nombre_proyecto`, `departamento_id`, `municipio`, `tipologia`, `estado`

### Estados del Proyecto
`BORRADOR` → `COTIZADO` → `EN_EJECUCION` → `PAUSADO` / `FINALIZADO` / `CANCELADO`

### Capacidades
- Búsqueda por nombre, código, departamento, municipio
- Registro de cliente (individual o jurídica con NIT/DPI)
- Selección de departamento (22 opciones de Guatemala)
- Selección de tipología constructiva (RESIDENCIALES, COMERCIALES, INDUSTRIALES, CIVILES, PÚBLICOS)

---

## 2. Presupuestos APU

### Propósito
Análisis de Precios Unitarios con renglones en orden cronológico, desglose de materiales, mano de obra y equipo.

### Campos Obligatorios
- `proyecto_id`, `version`, `estado`, `costo_directo_total`, `monto_indirectos`, `monto_utilidad`, `monto_imprevistos`, `monto_impuestos`, `precio_venta_total`

### Renglones de Proyecto
- `orden_cronologico`, `fase_constructiva`, `nombre`, `unidad_medida`, `cantidad_presupuestada`
- `pu_materiales`, `pu_mano_obra`, `pu_equipo`, `precio_unitario_directo`, `precio_unitario_venta`
- `subtotal_directo`, `subtotal_venta`, `porcentaje_avance_fisico`

### Integración del Presupuesto General
- Indirectos / Administración de Obra: 12%
- Utilidad de la Empresa Constructora: 10%
- Contingencias / Imprevistos: 5%
- IVA (12% sobre subtotal): 12%

---

## 3. Cotizaciones

### Propósito
Propuestas comerciales vinculadas a cliente y proyecto.

### Estados
`BORRADOR` → `ENVIADA` → `APROBADA` / `RECHAZADA` / `VENCIDA`

### Regla de Transición
Al aprobarse una cotización, el proyecto entra en `MODO EJECUCION` y todos los renglones pasan a `ACTIVO`.

---

## 4. Bodega y Compras por Renglón

### Propósito
Control de compras de materiales vinculadas obligatoriamente a renglones de presupuesto.

### Tipos de Movimiento de Bodega
- `ENTRADA_COMPRA` — Material recibido de compra
- `SALIDA_A_OBRA` — Despacho de material al frente de obra
- `DEVOLUCION_BODEGA` — Devolución de material no utilizado
- `AJUSTE_INVENTARIO` — Ajuste de stock por conteo físico

### Alerta de Sobrecompra
Si `cantidad_comprada > cantidad_total_requerida` del renglón, se emite alerta visual sin bloquear el guardado.

### Movimiento Financiero Automático
Cada compra genera un `movimiento_financiero` de tipo `GASTO`, categoría `MATERIALES`.

---

## 5. Finanzas (Ingresos y Gastos)

### Propósito
Centralizar todos los movimientos financieros por proyecto y categoría.

### Categorías de Gasto
`MATERIALES`, `EQUIPO_Y_HERRAMIENTAS`, `SUBCONTRATOS` (subtipos: MAQUINARIA, ANDAMIAJE, PARALES_TELESCOPICOS, MADERA, OTRO_SUBCONTRATO), `GASTOS_PROPIOS`, `COMBUSTIBLE`, `GASTOS_DIRECTOS`, `IMPREVISTOS`, `PLANILLAS_MANO_OBRA`

### Categorías de Ingreso
`DISENO`, `MEDICION_TERRENOS`, `PLANIFICACION`, `SUPERVISION`, `ANTICIPOS_Y_AVANCES_OBRA`, `OTROS_INGRESOS`

### Métodos de Pago
`EFECTIVO`, `TRANSFERENCIA`, `CHEQUE`, `TARJETA`

---

## 6. Recursos Humanos, Contratos, Asistencia y Planillas

### Propósito
Gestión completa de personal, contratos individuales, asistencia diaria y planillas de pago.

### Entidades
- **Personal:** datos del trabajador, salario diario base, estado (ACTIVO/INACTIVO/LISTA_NEGRA)
- **ContratoPersonal:** vinculación personal-proyecto, puesto asignado, salario pactado, bonificación diaria
- **AsistenciaDiaria:** registro diario con estado (PRESENTE/MEDIO_DIA/AUSENTE/PERMISO_GOCE/SUSPENDIDO), horas ordinarias y extra
- **Planilla:** período (SEMANAL/QUINCENAL/MENSUAL), totales devengado/deducciones/liquido, estado (BORRADOR/APROBADA/PAGADA)
- **PlanillaDetalle:** desglose por trabajador con montos ordinario, horas extra, bonificaciones, deducciones

### Regla de Transición de Planilla
Al pasar planilla a `PAGADA`, se genera automáticamente un `movimiento_financiero` de tipo `GASTO`, categoría `PLANILLAS_MANO_OBRA`.

---

## 7. Reportes y Exportación

### Propósito
Generar reportes ejecutivos en formato Excel (.xlsx) y PDF basados en las plantillas de referencia.

### Hojas de Reporte (basadas en plantillas GTQ)
1. **Resumen_Ejecutivo** — Indicadores consolidados del proyecto
2. **Presupuesto_Renglones** — Desglose por renglón con indirectos, utilidad, imprevistos, IVA
3. **Fisico_Financiero** — Valorización de avance y control de ingresos/desembolsos
4. **Gastos_Semanales** — Gastos semanales por categoría
5. **Gastos_Mensuales** — Gastos mensuales con conciliación FEL
6. **Fisico_Mensual** — Valorización física mensual
7. **Complementarios_Obra** — Planilla de mano de obra y compras/sobrecompras

### Formatos de Exportación
- **Excel (.xlsx):** Libro con múltiples hojas, estilos de encabezado, firmas
- **CSV:** Datos tabulares para hojas de cálculo
- **JSON:** Para integraciones
- **PDF:** Impresión con membrete (Generar → Guardar como PDF)

---

## 8. Pantallas y Rutas

| Ruta | Módulo | Descripción |
|------|--------|-------------|
| `/` | Dashboard | Tablero de control general |
| `/projects` | Proyectos | Listado y creación de proyectos |
| `/projects/:id` | Espacio de Trabajo | Dashboard del proyecto con KPIs |
| `/projects/:id/budgets` | Presupuestos APU | Formulario de presupuesto y renglones |
| `/projects/:id/expenses` | Compras/Gastos | Registro de compras por renglón |
| `/projects/:id/staff` | Asistencia | Registro diario de asistencia |
| `/projects/:id/payroll` | Planillas | Cálculo y gestión de planillas GT |
| `/projects/:id/inventory` | Bodega | Movimientos de bodega y stock |
| `/projects/:id/reports` | Reportes | Generación de reportes Excel/PDF |
| `/reports` | Centro de Informes | Exportación por módulo (CSV/JSON/PDF) |
