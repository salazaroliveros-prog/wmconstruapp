/**
 * Primitivas de exportación de documentos.
 * CSV, JSON, descarga de archivos, impresión/PDF con membrete y Excel (.xlsx).
 * No dependen del DOM salvo en las funciones de descarga/impresión.
 */

import * as XLSX from 'xlsx'

export type CsvValue = string | number | null | undefined

/** Escapa un valor para CSV (comillas, comas, saltos de línea). */
const escapeCsvValue = (value: CsvValue): string => {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/** Serializa encabezados y filas a texto CSV (delimitador `;`). */
export const toCsv = (headers: string[], rows: CsvValue[][]): string => {
  const lines = [headers.map(escapeCsvValue).join(';')]
  for (const row of rows) {
    lines.push(row.map(escapeCsvValue).join(';'))
  }
  return lines.join('\r\n')
}

/** Convierte un nombre en un nombre de archivo seguro. */
export const sanitizeFilename = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase() || 'documento'

/** Descarga un archivo de texto en el navegador. */
export const downloadText = (
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8',
): boolean => {
  try {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch {
    return false
  }
}

/** Descarga un CSV (con BOM para compatibilidad con Excel). */
export const downloadCsv = (filename: string, headers: string[], rows: CsvValue[][]): boolean =>
  downloadText(sanitizeFilename(filename) + '.csv', `\uFEFF${toCsv(headers, rows)}`, 'text/csv;charset=utf-8')

/** Descarga datos como JSON. */
export const downloadJson = (filename: string, data: unknown): boolean =>
  downloadText(sanitizeFilename(filename) + '.json', JSON.stringify(data, null, 2), 'application/json')

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export interface PrintTable {
  headers: string[]
  rows: CsvValue[][]
}

export interface PrintDocumentOptions {
  title: string
  subtitle?: string
  meta?: string
  summary?: { label: string; value: string }[]
  table: PrintTable
  totals?: { label: string; value: string }[]
}

const logoUrl = (): string => {
  try {
    return new URL(`${import.meta.env.BASE_URL}logo.png`, document.baseURI).href
  } catch {
    return 'logo.png'
  }
}

/**
 * Abre una ventana de impresión con membrete y tablas.
 * El usuario puede "Guardar como PDF" desde el diálogo de impresión.
 */
export const printDocument = (options: PrintDocumentOptions): boolean => {
  try {
    const win = window.open('', '_blank', 'width=900,height=1200')
    if (!win) return false

    const summaryHtml = options.summary?.length
      ? `<section class="summary">${options.summary
          .map((item) => `<div><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(item.value)}</strong></div>`)
          .join('')}</section>`
      : ''

    const rowsHtml = options.table.rows
      .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell ?? ''))}</td>`).join('')}</tr>`)
      .join('')

    const totalsHtml = options.totals?.length
      ? `<tfoot>${options.totals
          .map((item) => `<tr><td colspan="${Math.max(options.table.headers.length - 1, 0)}">${escapeHtml(item.label)}</td><td><strong>${escapeHtml(item.value)}</strong></td></tr>`)
          .join('')}</tfoot>`
      : ''

    const generatedAt = new Intl.DateTimeFormat('es-GT', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())

    win.document.write(`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(options.title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #16202b; margin: 0; padding: 32px; }
  .letterhead { display: flex; align-items: center; gap: 16px; padding: 16px 20px; background: #1e2a38; color: #f7f9fc; border-bottom: 3px solid #e3a81c; border-radius: 10px; }
  .letterhead img { width: 56px; height: 56px; object-fit: contain; background: #fff; border-radius: 8px; padding: 2px; }
  .letterhead strong { display: block; font-size: 18px; letter-spacing: .04em; }
  .letterhead span { font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: #f2c94c; }
  .letterhead time { margin-left: auto; font-size: 12px; color: #cfd8e3; }
  h1 { font-size: 22px; margin: 24px 0 4px; }
  .subtitle { color: #5b6675; margin: 0 0 16px; }
  .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
  .summary > div { border: 1px solid #dde4e8; border-radius: 8px; padding: 12px; background: #f8fafc; }
  .summary span { display: block; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: #5b6675; }
  .summary strong { font-size: 18px; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
  thead th { text-align: left; background: #1e2a38; color: #fff; padding: 8px 10px; }
  tbody td { padding: 8px 10px; border-bottom: 1px solid #e6ebf0; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  tfoot td { padding: 10px; border-top: 2px solid #1e2a38; text-align: right; font-variant-numeric: tabular-nums; }
  @media print { body { padding: 0; } .letterhead { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
  <header class="letterhead">
    <img src="${escapeHtml(logoUrl())}" alt="wmconstruapp" />
    <div><strong>wmconstruapp</strong><span>Gestión de proyectos</span></div>
    <time>${escapeHtml(generatedAt)}</time>
  </header>
  <h1>${escapeHtml(options.title)}</h1>
  ${options.subtitle ? `<p class="subtitle">${escapeHtml(options.subtitle)}</p>` : ''}
  ${options.meta ? `<p class="subtitle">${escapeHtml(options.meta)}</p>` : ''}
  ${summaryHtml}
  <table>
    <thead><tr>${options.table.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead>
    <tbody>${rowsHtml || `<tr><td colspan="${options.table.headers.length}">Sin registros</td></tr>`}</tbody>
    ${totalsHtml}
  </table>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 300); };</script>
</body>
</html>`)
    win.document.close()
    return true
  } catch {
    return false
  }
}

/**
 * Descarga un libro de Excel (.xlsx) con múltiples hojas a partir de un array
 * de hojas de reporte. Cada fila es un array de celdas { c: valor, t?: tipo }.
 * Los estilos de encabezado (fondo oscuro, texto blanco, borde inferior) se
 * aplican a la primera fila de cada hoja.
 */
export const downloadXlsx = (
  filename: string,
  hojas: Array<{
    nombre: string
    filas: Array<Array<{ c: string | number; t?: 'n' | 'd' }>>
    anchosColumnas?: number[]
    titulo?: string
    subtitulo?: string
    resumen?: Array<{ label: string; value: string }>
    firmas?: boolean
  }>,
): boolean => {
  try {
    const workbook = XLSX.utils.book_new()

    for (const hoja of hojas) {
      const datos: Array<Array<string | number>> = []

      // Título y subtítulo de la hoja
      if (hoja.titulo) {
        datos.push([hoja.titulo])
      }
      if (hoja.subtitulo) {
        datos.push([hoja.subtitulo])
      }
      if (hoja.titulo || hoja.subtitulo) {
        datos.push([])
      }

      // Resumen (si existe)
      if (hoja.resumen?.length) {
        datos.push(['RESUMEN'])
        for (const item of hoja.resumen) {
          datos.push([item.label, item.value])
        }
        datos.push([])
      }

      // Cabecera y filas de datos
      if (hoja.filas.length > 0) {
        // Primera fila = encabezados
        const encabezado = hoja.filas[0].map((c) => String(c.c ?? ''))
        datos.push(encabezado)

        // Resto de filas
        for (let i = 1; i < hoja.filas.length; i++) {
          const fila = hoja.filas[i]
          if (fila.length === 0) {
            datos.push([])
            continue
          }
          const filaValores: Array<string | number> = []
          for (const celda of fila) {
            if (celda.t === 'n') {
              filaValores.push(typeof celda.c === 'number' ? celda.c : Number(celda.c) || 0)
            } else if (celda.t === 'd') {
              filaValores.push(String(celda.c))
            } else {
              filaValores.push(typeof celda.c === 'number' ? celda.c : String(celda.c ?? ''))
            }
          }
          datos.push(filaValores)
        }
      }

      // Firmas (si existen)
      if (hoja.firmas) {
        datos.push([])
        datos.push(['______________________________', '______________________________', '______________________________'])
        datos.push(['ELABORÓ / RESIDENTE DE OBRA', 'REVISÓ / CONTROL PRESUPUESTAL', 'APROBÓ / GERENCIA GENERAL'])
      }

      const worksheet = XLSX.utils.aoa_to_sheet(datos)

      // Anchos de columna
      if (hoja.anchosColumnas) {
        const cols = hoja.anchosColumnas.map((w) => ({ wch: w }))
        worksheet['!cols'] = cols
      }

      // Estilo de encabezado: encontrar la fila de datos (después de título/subtítulo/resumen)
      let filaEncabezado = 0
      if (hoja.titulo) filaEncabezado++
      if (hoja.subtitulo) filaEncabezado++
      if (hoja.titulo || hoja.subtitulo) filaEncabezado++ // fila vacía
      if (hoja.resumen?.length) {
        filaEncabezado += 1 // RESUMEN
        filaEncabezado += hoja.resumen.length
        filaEncabezado += 1 // fila vacía
      }
      filaEncabezado += 0 // base 0

      const rango = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
      const filaEncabezadoIdx = filaEncabezado

      for (let col = rango.s.c; col <= rango.e.c; col++) {
        const celdaRef = XLSX.utils.encode_cell({ r: filaEncabezadoIdx, c: col })
        const celda = worksheet[celdaRef]
        if (celda) {
          celda.s = {
            fill: { fgColor: { rgb: '1E2A38' } },
            font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 11 },
            border: { bottom: { style: 'thin', color: { rgb: '1E2A38' } } },
          }
        }
      }

      // Estilo de filas de firma
      if (hoja.firmas) {
        const ultimaFila = rango.e.r
        for (let col = rango.s.c; col <= Math.min(rango.s.c + 2, rango.e.c); col++) {
          const celdaRef = XLSX.utils.encode_cell({ r: ultimaFila - 1, c: col })
          const celda = worksheet[celdaRef]
          if (celda) {
            celda.s = { border: { top: { style: 'thin', color: { rgb: '000000' } } } }
          }
        }
        for (let col = rango.s.c; col <= Math.min(rango.s.c + 2, rango.e.c); col++) {
          const celdaRef = XLSX.utils.encode_cell({ r: ultimaFila, c: col })
          const celda = worksheet[celdaRef]
          if (celda) {
            celda.s = { font: { bold: true, sz: 10 } }
          }
        }
      }

      XLSX.utils.book_append_sheet(workbook, worksheet, hoja.nombre.slice(0, 31))
    }

    XLSX.writeFile(workbook, `${sanitizeFilename(filename)}.xlsx`)
    return true
  } catch {
    return false
  }
}
