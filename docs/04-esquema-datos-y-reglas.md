# 04. Esquema de Entidades, Relaciones y Reglas de Negocio

## 1. Catálogos Maestros

### 1.1 Departamentos de Guatemala (`departamentos`)

Debe precargarse con los 22 departamentos oficiales y su factor de ajuste regional.

| Campo | Tipo | Requisito | Descripción |
|-------|------|-----------|-------------|
| `id` | STRING | PK | Identificador único |
| `codigo` | STRING | NOT NULL | Código (ej. `GT-01`) |
| `nombre` | STRING | NOT NULL | Nombre del departamento |
| `region` | STRING | NOT NULL | Región (Metropolitana, Nororiente, Central, etc.) |
| `factor_materiales` | NUMERIC(6,4) | DEFAULT 1.0000 | Factor de ajuste de precios de materiales |
| `factor_mano_obra` | NUMERIC(6,4) | DEFAULT 1.0000 | Factor de ajuste de mano de obra |
| `factor_transporte` | NUMERIC(6,4) | DEFAULT 1.0000 | Factor de ajuste de transporte |

**Lista de los 22 departamentos:**
Alta Verapaz, Baja Verapaz, Chimaltenango, Chiquimula, El Progreso, Escuintla, Guatemala, Huehuetenango, Izabal, Jalapa, Jutiapa, Petén, Quetzaltenango, Quiché, Retalhuleu, Sacatepéquez, San Marcos, Santa Rosa, Sololá, Suchitepéquez, Totonicapán, Zacapa.

### 1.2 Tipologías Constructivas (`tipologias`)

| Valor | Descripción |
|-------|-------------|
| `RESIDENCIALES` | Vivienda unifamiliar, multifamiliar, urbanizaciones |
| `COMERCIALES` | Locales, plazas, oficinas, bodegas comerciales |
| `INDUSTRIALES` | Naves industriales, losas de alta resistencia, estructuras metálicas pesadas |
| `CIVILES` | Pavimentación, drenajes, muros de contención, pozos, puentes, movimiento de tierras |
| `PÚBLICOS` | Escuelas, salones comunales, puestos de salud, infraestructura municipal |

### 1.3 Categorías Financieras

**Tipo GASTO:**
- `MATERIALES`
- `EQUIPO_Y_HERRAMIENTAS`
- `SUBCONTRATOS` (subtipos: MAQUINARIA, ANDAMIAJE, PARALES_TELESCOPICOS, MADERA, OTRO_SUBCONTRATO)
- `GASTOS_PROPIOS`
- `COMBUSTIBLE`
- `GASTOS_DIRECTOS`
- `IMPREVISTOS`
- `PLANILLAS_MANO_OBRA`

**Tipo INGRESO:**
- `DISENO`
- `MEDICION_TERRENOS`
- `PLANIFICACION`
- `SUPERVISION`
- `ANTICIPOS_Y_AVANCES_OBRA`
- `OTROS_INGRESOS`

## 2. Entidades Principales

### 2.1 Clientes (`clientes`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `tipo_persona` | ENUM (INDIVIDUAL, JURIDICA) | NOT NULL |
| `nombre_razon_social` | STRING | NOT NULL |
| `nit` | STRING | UNIQUE |
| `dpi_representante` | STRING | |
| `telefono` | STRING | |
| `correo` | STRING | |
| `direccion` | TEXT | |
| `created_at` | TIMESTAMP | |

### 2.2 Proyectos (`proyectos`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `codigo_proyecto` | STRING | UNIQUE, NOT NULL |
| `cliente_id` | STRING | FK -> clientes.id, NOT NULL |
| `departamento_id` | STRING | FK -> departamentos.id, NOT NULL |
| `municipio` | STRING | NOT NULL |
| `direccion_exacta` | TEXT | |
| `coordenadas_gps` | STRING | |
| `nombre_proyecto` | STRING | NOT NULL |
| `tipologia` | ENUM | NOT NULL |
| `estado` | ENUM | NOT NULL |
| `fecha_inicio_estimada` | DATE | |
| `fecha_inicio_real` | DATE | |
| `fecha_fin_estimada` | DATE | |
| `porcentaje_indirectos` | NUMERIC(5,2) | |
| `porcentaje_utilidad` | NUMERIC(5,2) | |
| `porcentaje_imprevistos` | NUMERIC(5,2) | |
| `porcentaje_impuestos` | NUMERIC(5,2) | |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Estados:** `BORRADOR` | `COTIZADO` | `EN_EJECUCION` | `PAUSADO` | `FINALIZADO` | `CANCELADO`

### 2.3 Insumos (`insumos`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `codigo` | STRING | UNIQUE, NOT NULL |
| `tipo` | ENUM (MATERIAL, MANO_OBRA, EQUIPO_HERRAMIENTA) | NOT NULL |
| `nombre` | STRING | NOT NULL |
| `unidad_medida` | STRING | NOT NULL |
| `precio_base_gtq` | NUMERIC(14,4) | NOT NULL |
| `porcentaje_desperdicio_default` | NUMERIC(5,2) | DEFAULT 0.00 |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

### 2.4 Presupuestos (`presupuestos`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `proyecto_id` | STRING | FK -> proyectos.id, NOT NULL |
| `version` | INT | DEFAULT 1 |
| `estado` | ENUM | NOT NULL |
| `costo_directo_total` | NUMERIC(14,2) | |
| `monto_indirectos` | NUMERIC(14,2) | |
| `monto_utilidad` | NUMERIC(14,2) | |
| `monto_imprevistos` | NUMERIC(14,2) | |
| `monto_impuestos` | NUMERIC(14,2) | |
| `precio_venta_total` | NUMERIC(14,2) | |
| `duracion_total_dias_habiles` | INT | |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Estados:** `EN_EDICION` | `APROBADO_INTERNO` | `VINCULADO_COTIZACION`

### 2.5 Renglones de Proyecto (`proyecto_renglones`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `presupuesto_id` | STRING | FK -> presupuestos.id |
| `proyecto_id` | STRING | FK -> proyectos.id |
| `orden_cronologico` | INT | NOT NULL |
| `fase_constructiva` | STRING | NOT NULL |
| `nombre` | STRING | NOT NULL |
| `unidad_medida` | STRING | NOT NULL |
| `cantidad_presupuestada` | NUMERIC(14,4) | NOT NULL |
| `cuadrillas_asignadas` | INT | DEFAULT 1 |
| `rendimiento_mo_diario` | NUMERIC(12,4) | NOT NULL |
| `dias_estimados` | INT | NOT NULL |
| `pu_materiales` | NUMERIC(14,4) | |
| `pu_mano_obra` | NUMERIC(14,4) | |
| `pu_equipo` | NUMERIC(14,4) | |
| `precio_unitario_directo` | NUMERIC(14,4) | |
| `precio_unitario_venta` | NUMERIC(14,4) | |
| `subtotal_directo` | NUMERIC(14,2) | |
| `subtotal_venta` | NUMERIC(14,2) | |
| `estado_ejecucion` | ENUM | NOT NULL |
| `porcentaje_avance_fisico` | NUMERIC(5,2) | DEFAULT 0.00 |
| `es_renglon_extra` | BOOLEAN | DEFAULT FALSE |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Estado ejecución:** `PENDIENTE` | `ACTIVO` | `EN_PROCESO` | `COMPLETADO`

### 2.6 Materiales por Renglón (`proyecto_renglon_materiales`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `proyecto_renglon_id` | STRING | FK -> proyecto_renglones.id |
| `insumo_id` | STRING | FK -> insumos.id |
| `cantidad_teorica` | NUMERIC(14,4) | |
| `porcentaje_desperdicio` | NUMERIC(5,2) | |
| `cantidad_total_requerida` | NUMERIC(14,4) | Incluye desperdicio |
| `cantidad_comprada` | NUMERIC(14,4) | DEFAULT 0.0000 |
| `cantidad_despachada_obra` | NUMERIC(14,4) | DEFAULT 0.0000 |
| `precio_unitario_presupuestado` | NUMERIC(14,4) | |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

### 2.7 Cotizaciones (`cotizaciones`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `numero_cotizacion` | STRING | UNIQUE |
| `proyecto_id` | STRING | FK -> proyectos.id |
| `presupuesto_id` | STRING | FK -> presupuestos.id |
| `cliente_id` | STRING | FK -> clientes.id |
| `fecha_emision` | DATE | |
| `dias_validez` | INT | DEFAULT 15 |
| `condiciones_pago` | TEXT | |
| `notas_alcance` | TEXT | |
| `estado` | ENUM | NOT NULL |
| `fecha_aprobacion` | TIMESTAMP | |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Estados:** `BORRADOR` | `ENVIADA` | `APROBADA` | `RECHAZADA` | `VENCIDA`

### 2.8 Compras (`compras`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `proyecto_id` | STRING | FK -> proyectos.id, NOT NULL |
| `proveedor` | STRING | NOT NULL |
| `numero_factura_recibo` | STRING | |
| `fecha_compra` | DATE | NOT NULL |
| `monto_total` | NUMERIC(14,2) | NOT NULL |
| `comprobante_url` | TEXT | |
| `estado` | ENUM | NOT NULL |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Estados:** `REGISTRADA` | `RECIBIDA_BODEGA` | `ANULADA`

### 2.9 Detalles de Compra (`compra_detalles`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `compra_id` | STRING | FK -> compras.id |
| `proyecto_renglon_id` | STRING | FK -> proyecto_renglones.id, NOT NULL |
| `insumo_id` | STRING | FK -> insumos.id |
| `descripcion_item` | STRING | NOT NULL |
| `unidad_medida` | STRING | NOT NULL |
| `cantidad_comprada` | NUMERIC(14,4) | NOT NULL |
| `precio_unitario_real` | NUMERIC(14,4) | NOT NULL |
| `subtotal` | NUMERIC(14,2) | NOT NULL |
| `created_at` | TIMESTAMP | |

### 2.10 Movimientos de Bodega (`movimientos_bodega`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `proyecto_id` | STRING | FK -> proyectos.id |
| `proyecto_renglon_id` | STRING | FK -> proyecto_renglones.id, NOT NULL |
| `insumo_id` | STRING | FK -> insumos.id |
| `tipo_movimiento` | ENUM | NOT NULL |
| `cantidad` | NUMERIC(14,4) | NOT NULL |
| `recibido_por` | STRING | |
| `fecha_movimiento` | TIMESTAMP | NOT NULL |
| `created_at` | TIMESTAMP | |

**Tipos:** `ENTRADA_COMPRA` | `SALIDA_A_OBRA` | `DEVOLUCION_BODEGA` | `AJUSTE_INVENTARIO`

### 2.11 Movimientos Financieros (`movimientos_financieros`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `proyecto_id` | STRING | FK -> proyectos.id, NOT NULL |
| `tipo` | ENUM (INGRESO, GASTO) | NOT NULL |
| `categoria` | ENUM | NOT NULL |
| `subcategoria` | STRING | |
| `referencia_origen_tipo` | ENUM (COMPRA, PLANILLA, MANUAL, COTIZACION) | |
| `referencia_origen_id` | STRING | |
| `proyecto_renglon_id` | STRING | FK -> proyecto_renglones.id |
| `concepto` | STRING | NOT NULL |
| `numero_documento` | STRING | |
| `fecha` | DATE | NOT NULL |
| `monto` | NUMERIC(14,2) | NOT NULL |
| `metodo_pago` | ENUM (EFECTIVO, TRANSFERENCIA, CHEQUE, TARJETA) | |
| `comprobante_url` | TEXT | |
| `created_at` | TIMESTAMP | |

### 2.12 Personal (`personal`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `nombres` | STRING | NOT NULL |
| `apellidos` | STRING | NOT NULL |
| `dpi` | STRING | UNIQUE, NOT NULL |
| `nit` | STRING | |
| `telefono` | STRING | |
| `direccion` | TEXT | |
| `contacto_emergencia_nombre` | STRING | |
| `contacto_emergencia_telefono` | STRING | |
| `especialidad_puesto` | STRING | NOT NULL |
| `salario_diario_base` | NUMERIC(12,2) | NOT NULL |
| `cuenta_bancaria` | STRING | |
| `estado` | ENUM | NOT NULL |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Estado:** `ACTIVO` | `INACTIVO` | `LISTA_NEGRA`

### 2.13 Plantillas de Contratos (`plantillas_contratos`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `nombre_plantilla` | STRING | NOT NULL |
| `cuerpo_html_markdown` | TEXT | |
| `activa` | BOOLEAN | DEFAULT TRUE |
| `created_at` | TIMESTAMP | |

### 2.14 Contratos Personal (`contratos_personal`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `codigo_contrato` | STRING | UNIQUE |
| `personal_id` | STRING | FK -> personal.id, NOT NULL |
| `proyecto_id` | STRING | FK -> proyectos.id, NOT NULL |
| `plantilla_contrato_id` | STRING | FK -> plantillas_contratos.id |
| `puesto_asignado` | STRING | NOT NULL |
| `salario_diario_pactado` | NUMERIC(12,2) | NOT NULL |
| `bonificacion_diaria` | NUMERIC(12,2) | DEFAULT 0.00 |
| `fecha_inicio` | DATE | NOT NULL |
| `fecha_fin_estimada` | DATE | |
| `documento_generado_url` | TEXT | |
| `estado` | ENUM | NOT NULL |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Estado:** `VIGENTE` | `FINALIZADO` | `RESCINDIDO`

### 2.15 Asistencia Diaria (`asistencia_diaria`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `proyecto_id` | STRING | FK -> proyectos.id, NOT NULL |
| `contrato_id` | STRING | FK -> contratos_personal.id, NOT NULL |
| `personal_id` | STRING | FK -> personal.id, NOT NULL |
| `proyecto_renglon_id` | STRING | FK -> proyecto_renglones.id |
| `fecha` | DATE | NOT NULL |
| `estado_asistencia` | ENUM | NOT NULL |
| `horas_ordinarias` | NUMERIC(4,2) | DEFAULT 8.00 |
| `horas_extra` | NUMERIC(4,2) | DEFAULT 0.00 |
| `observaciones` | STRING | |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Restricción:** UNIQUE(contrato_id, fecha)

**Estado asistencia:** `PRESENTE` | `MEDIO_DIA` | `AUSENTE` | `PERMISO_GOCE` | `SUSPENDIDO`

### 2.16 Planillas (`planillas`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `proyecto_id` | STRING | FK -> proyectos.id, NOT NULL |
| `periodo_inicio` | DATE | NOT NULL |
| `periodo_fin` | DATE | NOT NULL |
| `tipo_periodo` | ENUM | NOT NULL |
| `total_devengado` | NUMERIC(14,2) | |
| `total_deducciones` | NUMERIC(14,2) | |
| `total_liquido_pagar` | NUMERIC(14,2) | |
| `estado` | ENUM | NOT NULL |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Tipo período:** `SEMANAL` | `QUINCENAL` | `MENSUAL`

**Estado planilla:** `BORRADOR` | `APROBADA` | `PAGADA`

### 2.17 Detalles de Planilla (`planilla_detalles`)

| Campo | Tipo | Requisito |
|-------|------|-----------|
| `id` | STRING | PK |
| `planilla_id` | STRING | FK -> planillas.id |
| `personal_id` | STRING | FK -> personal.id |
| `contrato_id` | STRING | FK -> contratos_personal.id |
| `dias_trabajados` | NUMERIC(5,2) | |
| `monto_ordinario` | NUMERIC(12,2) | |
| `monto_horas_extra` | NUMERIC(12,2) | |
| `bonificaciones` | NUMERIC(12,2) | |
| `deducciones_anticipos` | NUMERIC(12,2) | |
| `liquido_recibir` | NUMERIC(12,2) | |
| `created_at` | TIMESTAMP | |

## 3. Reglas de Automatización

### 3.1 Activación de Modo Ejecución
Cuando `cotizaciones.estado` cambia a `APROBADA`:
1. Cambia `proyectos.estado` a `EN_EJECUCION`
2. Cambia todos los `proyecto_renglones` del presupuesto vinculado de `PENDIENTE` a `ACTIVO`
3. Bloquea edición destructiva del presupuesto base; cambios posteriores requieren `es_renglon_extra = true`

### 3.2 Registro de Compra en Bodega
Al guardar `compra_detalles`:
1. Suma `cantidad_comprada` al acumulado de `proyecto_renglon_materiales.cantidad_comprada`
2. Si `cantidad_comprada > cantidad_total_requerida`, emite alerta visual de sobrecompra (sin bloquear)
3. Genera `movimiento_financiero` tipo `GASTO`, categoría `MATERIALES`

### 3.3 Cierre y Pago de Planilla
Cuando `planillas.estado` cambia a `PAGADA`:
1. Genera `movimiento_financiero` tipo `GASTO`, categoría `PLANILLAS_MANO_OBRA` por `total_liquido_pagar`
