# 07. Reglas propias de UI visual (diseño, desktop y móvil Android/iOS)

Estas reglas rigen la interfaz de `wmconstruapp` a partir de la versión actualizada en la que `validate` (typecheck + tests + stylelint + build) pasa en verde. Se añaden al `docs/05-ui-ux-y-movil.md` sin contradecirlo.

## 1. Stack de estilos (sin Tailwind)

Por decisión de arquitectura (AGENTS.md), **no se instala Tailwind ni librerías CSS externas pesadas**. Todas las utilidades de tipo Tailwind que consumen los componentes (`flex`, `px-3`, `bg-white`, `text-slate-900`, `rounded-lg`, `gap-2`, `sm:`, `md:`, `lg:`, `print:`, valores arbitrarios como `min-h-[44px]`, `text-[11px]`, `bg-white/95`, `focus:ring-2`, `disabled:opacity-50`) se implementan **manualmente en `src/index.css`** sobre los tokens de diseño existentes (`--color-*`, `--glass-*`, `--shadow-*`, `--space-*`).

Regla: antes de usar una clase de utilidad en cualquier `.tsx`, debe existir su regla en `src/index.css`. Si falta, se añade al final del archivo en la sección correspondiente (utilidades, componentes o responsive).

## 2. Tokens de diseño (fuente única de verdad)

- Colores: se derivan de `--color-bg`, `--color-text`, `--color-primary`, `--color-accent`, `--color-success`, `--color-warning`, `--color-danger` y sus variantes `soft`/`strong`.
- Gris/estructura: variables `--ui-slate-*`, `--ui-teal-*`, `--ui-amber-*`, `--ui-rose-*`, `--ui-blue-*`, `--ui-emerald-*` definidas en `:root`.
- Espaciado: `--space-1` a `--space-10`; utilidades `p-*`, `px-*`, `py-*`, `m-*`, `mt-*`, `mb-*`.
- Radios: `--ui-radius`, `--ui-radius-lg`, `--ui-radius-xl`.
- Cifras monetarias GTQ: `font-variant-numeric: tabular-nums` obligatorio en tablas de montos, cantidades y fechas (clase `.tabular-nums`).
- Fondo por defecto: `--color-bg` (tema claro Steel). En tema oscuro se aplica vía `ThemeContext` sobre `:root`.

## 3. Layout y breakpoints (mobile-first)

- `sm` ≥ 640px, `md` ≥ 768px, `lg` ≥ 1024px.
- Escritorio (≥1024px): barra lateral fija (`app-shell-sidebar`, `lg:block`), topbar fija, menú hamburguer y barra inferior ocultos.
- Móvil (<768px): cajón lateral desde el hamburguer (`lg:hidden`), **BottomNavigation fija abajo** con exactamente 5 accesos directos: `Proyectos`, `Bodega`, `Asistencia`, `Gastos`, `Reportes` (orden fijo del spec).
- Viewport móvil: `min-height: 100dvh`; padding de contenido inferior para no tapar el `BottomNavigation`; `env(safe-area-inset-bottom)` en el nav inferior.
- Objetivos táctiles: mínimo 44×44 px en botones e inputs de campo.
- Impresión: `.print:hidden` oculta sidebar, topbar, navs y barra inferior; `.print:p-0` elimina relleno.

## 4. Componentes semánticos obligatorios (definidos en `src/index.css`)

| Componente | Clase | Uso |
|---|---|---|
| Botón primario | `.btn-primary` | Acción principal, fondo `--color-primary` |
| Botón secundario | `.btn-secondary` | Borde sutil, fondo transparente |
| Botón vidrio | `.btn-glass`, `.btn-glass-primary`, `.btn-glass-secondary` | Panel de cristal |
| Enlace-botón | `.link-button` | Texto subrayado, color acento |
| Toggle contraseña | `.password-toggle` | 36×36, sin borde |
| Input vidrio | `.input-glass`, `.textarea-glass` | Fondo vidrio, icono a la izquierda |
| Etiqueta formulario | `.form-group` + `label` | Bloque, 0.875rem, texto-muted |
| Vidrio genérico | `.glass`, `.glass-hover` | Tarjetas y paneles |
| Toast / notificación | `.toast`, `.toast-icon`, `.toast-body`, `.toast-action`, `.toast-close` | Centro de notificaciones fijo superior-derecho |
| Chip de estado | `.status-chip`, `.status-neutral`, `.status-warning` | Píldora 1rem, texto 0.75rem negrita |
| Panel de apariencia | `.ap-*` (ap-backdrop, ap-panel, ap-switch, ap-chip, etc.) | Personalización visual y cristal |
| Módulo/CRUD | `.module-*` (module-page, module-record, module-empty, etc.) | Listas y formularios de módulos |
| Gráficos | `.chart-card`, `.bar-track`, `.bar-fill`, `.donut-chart`, `.cash-*` | Barras, donut, flujo de caja |
| IA | `.ai-panel`, `.ai-item`, `.ai-badge`, `.ai-empty` | Asistente IA |
| Métricas/KPI | `.metric-value`, `.metric-heading`, `.metric-trend` | Tarjetas KPI con tabular-nums |
| Barra inferior móvil | `.app-bottom-nav`, `.bottom-nav-grid`, `.bottom-nav-item`, `.bottom-nav-item-active` | 5 columnas, solo móvil |

## 5. Estados y retroalimentación

- Vacío: `.module-empty` con `.module-empty-mark` y `.module-empty-records`, texto centrado y color muted.
- Cargando: `.animate-pulse` / `.animate-spin` + texto de estado.
- Error: borde y texto en `--color-danger` (`.text-rose-600`, `.border-rose-200`, `.bg-rose-50`).
- Éxito: `--color-success` (`.text-emerald-700`, `.bg-emerald-50`).
- Sincronización: chip verde = sincronizado, amarillo = pendiente, rojo = error (en `NotificationCenter` y `AppShell`).
- Focus visible: anillo de 2px `--color-accent` (`.focus:ring-2`, `.focus:border-teal-500`).
- Discapacitado: `opacity: 0.5`, `pointer-events: none` (`.disabled:opacity-50`, `[aria-disabled="true"]`).

## 6. Calidad y verificación obligatoria antes de terminar cada cambio de UI

1. `npm run typecheck` — sin errores de TypeScript.
2. `npm test -- --run` — todos los tests verdes.
3. `npm run lint:styles` — stylelint sin errores en `src/**/*.css`.
4. `npm run build` — build de Vite + `finalize-dist` exitoso.
5. Revisar que ninguna clase usada en `.tsx` falte en `src/index.css` (verificación de consistencia).
6. Revisar contraste y accesibilidad básica (ARIA, foco visible, objetivos táctiles ≥44px en móvil).

## 7. Prohibiciones

- No instalar Tailwind ni frameworks CSS pesados.
- No usar colores hardcodeados fuera de los tokens de diseño (excepto las utilidades gris/estructura ya definidas en `:root`).
- No eliminar ni alterar registros históricos de presupuestos aprobados; cambios vía órdenes de cambio o renglones extra (`es_renglon_extra = true`).
- No crear commits a menos que el usuario lo solicite explícitamente.
