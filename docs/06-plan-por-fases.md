# 06. Plan por Fases

## Fase 1: Base, Catálogos, Clientes y Proyectos

- [ ] Estructura de carpetas y configuración base (Vite, React 19, TypeScript, Tailwind/CSS)
- [ ] AGENTS.md y documentos de especificación (docs/01-06)
- [ ] Catálogo de 22 departamentos de Guatemala con factores regionales
- [ ] Catálogo de 5 tipologías constructivas
- [ ] Catálogo de insumos base (materiales, mano de obra, equipo)
- [ ] Módulo de Clientes (registro individual/jurídico con NIT/DPI)
- [ ] Módulo de Proyectos (registro con departamento, municipio, tipología)
- [ ] Almacenamiento offline-first (localStorage) con sincronización opcional a Firestore
- [ ] AppShell responsive (sidebar desktop, bottom bar móvil)
- **Definition of Done:** typecheck limpio, build exitoso, puede crear cliente y proyecto

## Fase 2: APU, Presupuestos y Cotizaciones

- [ ] Motor de cálculo APU (materiales, mano de obra, equipo por renglón)
- [ ] Renglones en orden cronológico por tipología
- [ ] Desglose de materiales con desperdicios y factores regionales
- [ ] Cálculo de rendimientos de mano de obra y duración
- [ ] Integración del presupuesto general (indirectos 12%, utilidad 10%, imprevistos 5%, IVA 12%)
- [ ] Módulo de Presupuestos (crear, editar, aprobar internamente)
- [ ] Módulo de Cotizaciones (generar, enviar, aprobar/rechazar)
- [ ] Transición a Modo Ejecución al aprobar cotización
- **Definition of Done:** Presupuesto APU calcula correctamente, cotización aprueba y activa modo ejecución

## Fase 3: Ejecución, Bodega y Finanzas

- [ ] Activación de renglones en modo ejecución (estado ACTIVO)
- [ ] Módulo de Compras por Renglón (vinculación obligatoria a proyecto_renglon_id)
- [ ] Módulo de Bodega (movimientos: entrada compra, salida a obra, devolución, ajuste)
- [ ] Alerta de sobrecompra (cantidad_comprada > cantidad_total_requerida)
- [ ] Generación automática de movimiento financiero (GASTO / MATERIALES)
- [ ] Módulo de Finanzas (ingresos y gastos por categoría y proyecto)
- [ ] Categorías de gasto e ingreso definidas en el esquema
- **Definition of Done:** Compra por renglón genera movimiento financiero y actualiza stock

## Fase 4: RRHH, Contratos, Asistencia y Planillas

- [ ] Módulo de Personal (directorio con salario diario base, especialidad)
- [ ] Plantillas de contratos individuales
- [ ] Módulo de Contratos (vinculación personal-proyecto, puesto, salario pactado)
- [ ] Módulo de Asistencia Diaria (registro con estado, horas ordinarias y extra)
- [ ] Motor de cálculo de planilla (IGSS, horas extra 1.5×, bonificaciones, anticipos)
- [ ] Estados de planilla: BORRADOR → APROBADA → PAGADA
- [ ] Generación automática de movimiento financiero (GASTO / PLANILLAS_MANO_OBRA) al pagar
- **Definition of Done:** Planilla calcula correctamente, al pagar genera movimiento financiero

## Fase 5: Reportes, Exportación y Optimización Móvil

- [ ] Generadores de reportes para las 7 hojas de las plantillas GTQ
- [ ] Exportación a Excel (.xlsx) con múltiples hojas usando SheetJS
- [ ] Exportación a CSV y JSON
- [ ] Impresión/PDF con membrete y bloque de firmas
- [ ] Página de Reportes con selector de proyecto, hojas y formato
- [ ] Optimización PWA (Workbox, manifest, service worker)
- [ ] Barra de navegación inferior móvil con 5 accesos directos
- [ ] Cola de sincronización offline con indicador de estado
- **Definition of Done:** Reportes generan Excel/PDF coincidentes con plantillas de referencia

## Fase 6: Pruebas y Despliegue

- [ ] Pruebas unitarias (Vitest) — cobertura crítica
- [ ] Pruebas e2e (Playwright) — flujos principales
- [ ] Linter CSS (Stylelint)
- [ ] Build de producción y PWA precache
- [ ] Despliegue en GitHub Pages (build:legacy)
- **Definition of Done:** `npm run validate` pasa completamente
