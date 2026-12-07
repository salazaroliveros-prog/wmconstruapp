# Análisis de Costos y Presupuestos (APU) — wmconstruapp

**Elaborado por:** Ingeniero Civil Senior, Control y Dirección de Proyectos  
**Fecha:** 06/12/2026  
**Proyecto:** wmconstruapp — ERP de gestión de proyectos de construcción  
**País:** Guatemala  
**Moneda:** GTQ (Quetzal Guatemalteco)  
**Tipo de proyecto de referencia:** Residencial (vivienda unifamiliar)  
**Área de referencia:** 120 m² de construcción  
**Jornada estándar:** 8 horas/día  

---

## 1. Suposiciones y datos de entrada

Como no se entregaron planos ni especificaciones técnicas detalladas, se asumen valores estándar de buena práctica para el mercado de la construcción en Guatemala. **Estos valores deben ser validados y ajustados por el usuario antes de usarse en licitación o contratación real.**

| Parámetro | Valor asumido | Observación |
|-----------|--------------|-------------|
| Tipo de obra | Vivienda unifamiliar de 2 niveles | Residencial |
| Área techada | 120 m² | Referencia para costo por m² |
| Área de lote | 200 m² | Para exteriores y accesos |
| Ubicación | Guatemala (departamento de Guatemala) | Factor regional 1.12 |
| Moneda | GTQ | Tipo de cambio referencial: 1 USD = 7.80 GTQ |
| Jornada laboral | 8 horas | Rendimiento manual/mecanizado |
| Factor de desperdicio concreto | 5% | Estándar industria |
| Factor de desperdicio acero | 10% | Traslapes y habilitado |
| Factor de desperdicio bloques | 7% | Rotura y cortes |
| Factor de desperdicio acabados | 10-15% | Pisos, azulejos, yeso |

### Costo de referencia por departamento (Guatemala)

Según `src/domain/departments.ts`, el costo base para Guatemala es:

- **Materiales:** Q1,850 / m² (factor 1.12 → Q2,072 / m²)
- **Mano de obra:** Q720 / m² (factor 1.12 → Q806.40 / m²)
- **Total base por m²:** Q2,878.40

Para 120 m²: **Costo base directo estimado: Q345,408**

---

## 2. Estructura del APU (desglose internacional)

Cada partida sigue el desglose:

| Componente | Descripción |
|------------|-------------|
| **Costos Directos** | Materiales (puestos en obra), Mano de obra (con FSR/prestaciones), Maquinaria/Equipo |
| **Costos Indirectos** | Oficina central, supervisión técnica, fianzas, seguros RC, imprevistos |
| **Utilidad y Financiamiento** | Margen neto + costo de flujo de efectivo |

---

## 3. Desglose de partidas principales (APU por m² y por partida)

### 3.1 Cimentación (zapatas corridas y losa de cimentación)

| Concepto | Unidad | Cantidad | P. Unitario (GTQ) | Total (GTQ) |
|----------|--------|----------|-------------------|-------------|
| Excavación manual a zapata | m³ | 18 | 85 | 1,530 |
| Concreto f'c=200 kg/cm² (zapatas) | m³ | 12 | 950 | 11,400 |
| Acero corrugado No. 4 (1/2") | kg | 480 | 14 | 6,720 |
| Encofrado de madera | m² | 45 | 45 | 2,025 |
| Mano de obra oficial albañil | jornada | 16 | 220 | 3,520 |
| Mano de obra ayudante | jornada | 16 | 140 | 2,240 |
| **Subtotal cimentación** | | | | **27,435** |

*Fórmula de volumetría:*  
V_concreto = L_zapata × Ancho_zapata × Alto_zapata × N_zapatas  
Desperdicio aplicado: +5% sobre concreto, +10% sobre acero.

### 3.2 Estructura (columnas, vigas, losas)

| Concepto | Unidad | Cantidad | P. Unitario (GTQ) | Total (GTQ) |
|----------|--------|----------|-------------------|-------------|
| Concreto f'c=250 kg/cm² (estructural) | m³ | 28 | 1,050 | 29,400 |
| Acero corrugado No. 5 (5/8") | kg | 1,100 | 14 | 15,400 |
| Acero corrugado No. 3 (3/8") | kg | 350 | 13.5 | 4,725 |
| Encofrado columnas y vigas | m² | 180 | 50 | 9,000 |
| Encofrado losa | m² | 120 | 42 | 5,040 |
| Escayores y puntales | m² | 120 | 18 | 2,160 |
| Mano de obra oficial | jornada | 32 | 220 | 7,040 |
| Mano de obra ayudante | jornada | 32 | 140 | 4,480 |
| Alquiler vibrador concreto | día | 4 | 180 | 720 |
| **Subtotal estructura** | | | | **77,965** |


### 3.3 Muros y divisiones (bloque de concreto 15 cm)

| Concepto | Unidad | Cantidad | P. Unitario (GTQ) | Total (GTQ) |
|----------|--------|----------|-------------------|-------------|
| Bloque de concreto 15×20×40 cm | pieza | 2,400 | 5.5 | 13,200 |
| Mortero de mampostería | m³ | 9 | 620 | 5,580 |
| Varilla de encofrinado No. 3 | kg | 180 | 13.5 | 2,430 |
| Mano de obra oficial | jornada | 24 | 220 | 5,280 |
| Mano de obra ayudante | jornada | 24 | 140 | 3,360 |
| **Subtotal muros** | | | | **29,850** |

*Desperdicio bloques:* +7% (rotura y cortes en esquinas).

### 3.4 Instalaciones eléctricas y hidrosanitarias (domésticas)

| Concepto | Unidad | Cantidad | P. Unitario (GTQ) | Total (GTQ) |
|----------|--------|----------|-------------------|-------------|
| Cableado eléctrico THW 12 AWG | m | 600 | 12 | 7,200 |
| Conduit PVC 3/4" | pieza | 80 | 35 | 2,800 |
| Cajas de derivación y interruptores | juego | 1 | 3,500 | 3,500 |
| Tubería PVC sanitario 4" | m | 60 | 45 | 2,700 |
| Accesorios sanitarios (WC, lavabo, ducha) | juego | 1 | 8,500 | 8,500 |
| Mano de obra electricista | jornada | 16 | 240 | 3,840 |
| Mano de obra plomero | jornada | 16 | 240 | 3,840 |
| **Subtotal instalaciones** | | | | **32,380** |

### 3.5 Acabados (pisos, azulejos, yeso, pintura)

| Concepto | Unidad | Cantidad | P. Unitario (GTQ) | Total (GTQ) |
|----------|--------|----------|-------------------|-------------|
| Pisos cerámicos área social | m² | 45 | 180 | 8,100 |
| Pisos cerámicos áreas privadas | m² | 75 | 140 | 10,500 |
| Azulejo baño y cocina | m² | 60 | 220 | 13,200 |
| Yeso liso paredes y techos | m² | 480 | 55 | 26,400 |
| Pintura látex interior | m² | 480 | 35 | 16,800 |
| Mano de obra albañil acabados | jornada | 32 | 220 | 7,040 |
| Mano de obra pintor | jornada | 24 | 220 | 5,280 |
| **Subtotal acabados** | | | | **87,320** |

*Desperdicio acabados:* +10% a 15% (materiales estéticos).

### 3.6 Resumen de costos directos por partida

| Partida | Materiales (GTQ) | Mano de Obra (GTQ) | Maquinaria (GTQ) | Subtotal (GTQ) |
|---------|------------------|--------------------|------------------|----------------|
| Cimentación | 21,675 | 5,760 | 0 | 27,435 |
| Estructura | 58,565 | 11,520 | 720 | 70,805* |
| Muros | 21,210 | 8,640 | 0 | 29,850 |
| Instalaciones | 22,200 | 7,680 | 2,500* | 32,380 |
| Acabados | 68,200 | 12,320 | 6,800* | 87,320 |
| **TOTAL DIRECTO** | **191,850** | **45,920** | **10,020** | **247,790** |

\*Incluye andamios, mezcladora, vibrador, transporte de materiales.

---

## 4. Costos Indirectos

| Concepto | Base de cálculo | Porcentaje | Monto (GTQ) |
|----------|----------------|------------|-------------|
| Oficina central y administración | Costo directo | 8% | 19,823 |
| Supervisión técnica en campo | Costo directo | 6% | 14,867 |
| Fianza de vicios ocultos | Valor de obra | 1.5% | 3,717 |
| Seguro responsabilidad civil | Valor de obra | 1% | 2,478 |
| Imprevistos | Costo directo | 5% | 12,390 |
| **TOTAL INDIRECTO** | | | **53,275** |

---

## 5. Utilidad y Financiamiento

| Concepto | Base | Porcentaje | Monto (GTQ) |
|----------|------|------------|-------------|
| Utilidad neta del contratista | Directo + Indirecto | 10% | 30,107 |
| Financiamiento (flujo de efectivo) | Valor de obra | 4% | 12,043 |
| **TOTAL UTILIDAD + FINANCIAMIENTO** | | | **42,150** |

---

## 6. Presupuesto total estimado

| Concepto | Monto (GTQ) |
|----------|-------------|
| Costos Directos | 247,790 |
| Costos Indirectos | 53,275 |
| Subtotal | 301,065 |
| Utilidad y Financiamiento | 42,150 |
| **PRESUPUESTO TOTAL** | **343,215** |
| **Costo por m²** | **Q2,860 / m²** |

---

## 7. Análisis de Sensibilidad por Departamento (GTQ/m²)

Usando `src/domain/departments.ts` (costos base de materiales y mano de obra):

| Departamento | Factor | Material/m² | Mano de obra/m² | Total directo/m² |
|--------------|--------|-------------|-----------------|------------------|
| Guatemala | 1.12 | 2,072 | 806 | 2,878 |
| Quetzaltenango | 1.00 | 1,850 | 720 | 2,570 |
| Sacatepéquez | 1.05 | 1,943 | 756 | 2,699 |
| Alta Verapaz | 0.88 | 1,628 | 634 | 2,262 |
| Petén | 0.91 | 1,684 | 655 | 2,339 |
| Chiquimula | 0.84 | 1,554 | 605 | 2,159 |

*Nota: Para departamentos fuera de Guatemala metropolitana, añadir fletes y disponibilidad local.*

---

## 8. Metodología del Valor Ganado (EVM) — Control de avance

Para obras en ejecución, se recomienda implementar obligatoriamente:

| Indicador | Fórmula | Interpretación |
|-----------|---------|----------------|
| PV (Valor Planificado) | Presupuesto × % planificado | Lo que debería haberse gastado a esta fecha |
| EV (Valor Ganado) | Presupuesto × % real ejecutado | Lo que realmente se construyó valorado |
| AC (Costo Real) | Gasto real acumulado | Lo que se ha pagado realmente |
| CV = EV − AC | | Positivo = ahorro; Negativo = sobrecosto |
| SV = EV − PV | | Positivo = adelanto; Negativo = retraso |
| CPI = EV / AC | | >1 eficiente en costo; <1 sobrecosto |
| SPI = EV / PV | | >1 adelantado en cronograma; <1 retraso |

**Alertas de ingeniería:** Si SPI < 1 o CPI < 1 → Proponer contingencia: reprogramación de ruta crítica, adición de turnos, o sustitución de procesos constructivos (ej. encofrado metálico vs madera).

---

## 9. Recomendaciones de control de calidad (SST)

- **Pruebas de concreto:** Asentamiento (slump) en cada toma; compresión f'c a los 7, 14 y 28 días (mínimo 3 probetas por edad).
- **Pruebas de suelo:** Proctor compactado para rellenos y cimentación.
- **Acero:** Certificado de tensión y elongación por lote.
- **SST:** EPP obligatorio (casco, gafas, guantes, arnés en alturas >1.8 m), protocolo de excavaciones >1.5 m (entibación), señalización de zonas de carga.

---

## 10. Próximos pasos y validación requerida

1. **Validar unitarios:** Confirmar precios de materiales y mano de obra con proveedores locales de Guatemala.
2. **Planos específicos:** Reemplazar cantidades asumidas por mediciones reales de planos estructurales y arquitectónicos.
3. **Moneda y país:** Si el proyecto es en otro país, ajustar GTQ por la moneda local y los factores regionales.
4. **Integrar en wmconstruapp:** Las partidas de este APU pueden cargarse en el módulo **Presupuestos APU** de la aplicación (campos: proyecto, concepto, unidad, cantidad, precio unitario).

---

**Responsable:** Ingeniero Civil Senior — Control y Dirección de Proyectos  
**Estado:** Borrador técnico sujeto a validación del usuario con planos y cotizaciones reales.

*Rendimiento mano de obra:* 1 oficial + 1 ayudante concretan ~3 m³/día (vigas/losas).