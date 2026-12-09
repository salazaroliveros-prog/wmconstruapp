# 01. Arquitectura y Flujo Operativo

## 1. Arquitectura del Sistema

La aplicación es una plataforma de gestión de proyectos de construcción para Guatemala, con arquitectura **offline-first / PWA**, construida sobre React 19 + Vite + TypeScript + Firebase + SheetJS.

### Capas

1. **Presentación (`src/pages/`, `src/components/`, `src/routes/`):** Interfaz de usuario, formularios, tablas, navegación.
2. **Dominio (`src/domain/`):** Reglas de negocio puras, motores de cálculo (APU, planillas, finanzas), generadores de reportes.
3. **Persistencia (`src/persistence/`):** Almacenamiento local-first (`localStorage`) con sincronización opcional a Firestore (`firebase-adapter.ts`).
4. **Infraestructura (`src/lib/`):** Utilidades de formato, exportación (CSV/JSON/XLSX/PDF), respaldo.

### Stack Tecnológico

| Capa | Tecnología | Versión |
|------|-----------|---------|
| UI | React | ^19.3.1 |
| Enrutamiento | React Router DOM | ^7.18.7 |
| Build tool | Vite | ^8.4.0 |
| Tipado | TypeScript | ^5.9.3 |
| Base de datos remota | Firebase Firestore | ^13.4.0 |
| Almacenamiento local | localStorage | nativo |
| Exportación Excel | SheetJS (xlsx) | latest |
| Pruebas | Vitest | ^5.1.2 |
| Linter CSS | Stylelint | ^18.2.0 |
| PWA | Workbox (vite-plugin-pwa) | ^2.0.0 |

## 2. Flujo de Estados del Proyecto

```
REGISTRO (Cliente + Proyecto)
    ↓
PRESUPUESTO (Renglones cronológicos, APU)
    ↓
COTIZACIÓN (Vinculada a cliente/proyecto)
    ↓ (Aprobada por cliente)
MODO EJECUCIÓN (proyecto.estado = EN_EJECUCION)
    ↓
BODEGA / COMPRAS (vinculadas por renglon_id)
    ↓
FINANZAS (Ingresos y Gastos por categoría)
    ↓
RRHH (Contratos, Asistencia, Planillas)
```

### Reglas de Transición

1. **Registro:** Se crea cliente y proyecto con departamento de Guatemala, municipio, ubicación y tipología constructiva.
2. **Presupuesto Cronológico:** Renglones ordenados en secuencia constructiva real, filtrados por tipología y departamento.
3. **Cotización:** Se genera a partir del presupuesto aprobado internamente. Al aprobarse, el proyecto habilita el Modo Ejecución.
4. **Modo Ejecución:** Todos los renglones pasan a `ACTIVO`. Se bloquea edición destructiva del presupuesto base; cambios posteriores requieren `es_renglon_extra = true`.
5. **Bodega y Compras:** Cada compra/salida se asocia obligatoriamente a `proyecto_id` y `proyecto_renglon_id`.
6. **Finanzas:** Centraliza movimientos por proyecto y categoría (GASTO / INGRESO).
7. **RRHH:** Contratos personales, asistencia diaria y planillas vinculadas al gasto del proyecto.

## 3. Principios de Diseño

- **Offline-first:** Toda operación escribe primero a localStorage; si Firebase está configurado, se encola para sincronización.
- **Trazabilidad:** Ninguna compra, despacho o avance se registra sin `proyecto_renglon_id` una vez en modo ejecución.
- **Integridad referencial:** No se eliminan ni alteran registros históricos aprobados; se usan órdenes de cambio o renglones extra.
