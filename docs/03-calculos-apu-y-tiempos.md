# 03. Cálculos APU y Tiempos de Ejecución

## 1. Principios Generales

Todos los cálculos son deterministas y trazables por renglón. No se permiten datos simulados ni valores quemados en los motores de cálculo. Toda la moneda es GTQ (Quetzal Guatemalteco).

## 2. Precisión Numérica

| Concepto | Tipo SQL | Decimales | Uso |
|----------|----------|-----------|-----|
| Precios unitarios | NUMERIC(14,4) | 4 | Costo por unidad de material, mano de obra, equipo |
| Rendimientos | NUMERIC(12,4) | 4 | Unidades producidas por jornada |
| Cantidades | NUMERIC(14,4) | 4 | m2, m3, ml, unidades, sacos, etc. |
| Subtotales | NUMERIC(14,2) | 2 | Totales financieros por renglón |
| Totales financieros | NUMERIC(14,2) | 2 | Presupuesto general, planillas, finanzas |

## 3. Fórmulas de Cálculo

### 3.1 Desglose de Materiales por Renglón

Para cada insumo `i` de un renglón:

```
Cmat,i = Q_renglón × r_mat,i × (1 + d_i / 100)
```

Donde:
- `Q_renglón`: cantidad total del renglón (m2, m3, ml, unidad)
- `r_mat,i`: rendimiento unitario teórico del material i por unidad de renglón
- `d_i`: porcentaje de desperdicio técnico configurable (5%–10% según insumo)

Costo unitario de material del renglón:

```
PU_mat = Σ [ r_mat,i × (1 + d_i/100) × P_mat,i,depto ]
```

Donde `P_mat,i,depto` incorpora el factor regional del departamento en Guatemala.

### 3.2 Rendimiento de Mano de Obra y Duración

```
Jornadas_renglón = Q_renglón / R_mo
```

Donde:
- `R_mo`: rendimiento de mano de obra por jornada (unidades por jornada de cuadrilla)

```
Duración_días = max(1, ⌈Jornadas_renglón / N_cuadrilla⌉)
```

Donde `N_cuadrilla` es el número de cuadrillas paralelas asignadas.

Costo unitario de mano de obra:

```
PU_mo = (Σ costos diarios de cuadrilla con prestaciones) / producción diaria de cuadrilla
```

### 3.3 Equipo, Maquinaria y Subcontratos

```
PU_eq = Σk ( Q_k / renglón × T_k )
```

Donde `T_k` es la tarifa por hora, jornada o unidad de subcontrato (maquinaria pesada, andamiaje, parales telescópicos, madera, transporte).

### 3.4 Costo Directo del Renglón

```
CD_renglón = PU_mat + PU_mo + PU_eq
Total_renglón = Q_renglón × CD_renglón
```

### 3.5 Precio de Venta / Cotización

Aplica porcentajes configurables por proyecto:

```
Subtotal Directo = Σ CD_renglón × Q_renglón
Indirectos = Subtotal × %_indirectos
Utilidad = Subtotal × %_utilidad
Imprevistos = Subtotal × %_imprevistos
Base Imponible = Subtotal + Indirectos + Utilidad + Imprevistos
Impuestos = Base Imponible × %_impuestos
Precio de Venta Total = Base Imponible + Impuestos
```

Porcentajes típicos por proyecto:
- Indirectos: 12%
- Utilidad: 10%
- Imprevistos: 5%
- IVA: 12%

## 4. Factores Regionales por Departamento

Cada departamento de Guatemala tiene factores de ajuste:
- `factor_materiales`: ajuste de precio de materiales (default 1.0000)
- `factor_mano_obra`: ajuste de costo de mano de obra (default 1.0000)
- `factor_transporte`: ajuste de costo de transporte (default 1.0000)

Estos factores se aplican multiplicando al precio base del insumo.

## 5. Tipologías Constructivas y Fases

| Tipología | Fases Constructivas Típicas |
|-----------|----------------------------|
| RESIDENCIALES | 01. Trabajos Preliminares, 02. Cimentación, 03. Estructura y Muros, 04. Acabados, 05. Instalaciones, 06. Entrega |
| COMERCIALES | 01. Trabajos Preliminares, 02. Cimentación y Piso, 03. Estructura y Cerramientos, 04. Acabados, 05. Instalaciones Comerciales |
| INDUSTRIALES | 01. Trabajos Preliminares, 02. Cimentación Pesada, 03. Estructura Metálica, 04. Losas de Alta Resistencia, 05. Instalaciones Industriales |
| CIVILES | 01. Movimiento de Tierras, 02. Drenajes, 03. Pavimentación, 04. Muros de Contención, 05. Señalización |
| PÚBLICOS | 01. Trabajos Preliminares, 02. Cimentación, 03. Estructura, 04. Albañilería, 05. Acabados, 06. Entrega y Pruebas |

## 6. Cálculo de Planilla (Guatemala)

### Horas Extra
Factor: 1.50× salario diario / 8 horas

### IGSS (Referencial)
- Techo salarial: Q 3,000.00
- Porcentaje obrero: 4.83%
- Porcentaje patronal: 12.67%

### Flujo de Planilla
1. Selección de proyecto, tipo de período y fechas
2. Cálculo automático usando días trabajados, horas extra, bonificaciones
3. Deducción de anticipos e IGSS referencial
4. Estados: BORRADOR → APROBADA → PAGADA
5. Al pagar, generar movimiento financiero GASTO / PLANILLAS_MANO_OBRA
