/**
 * Constructores de documentos de exportación (lógica de negocio).
 * Transforman registros de módulos en documentos estructurados con
 * resumen, tablas y totales, listos para CSV, JSON o impresión/PDF.
 */
import type { ModuleRecord } from './records'
import { fieldDate, fieldNumber, fieldText, recordStatus } from './records'
import type { ModuleForm } from '../routes/moduleCatalog'
import { formatCurrency, formatDate, formatNumber } from '../lib/format'
import type { CsvValue } from '../lib/export'

export interface ReportSummaryItem {
  label: string
  value: string
}

export interface ReportTable {
  headers: string[]
  rows: CsvValue[][]
}

export interface ReportDocument {
  title: string
  subtitle: string
  summary: ReportSummaryItem[]
  table: ReportTable
  totals: ReportSummaryItem[]
}

const money = (value: number): string => formatCurrency(value)

/** Documento de presupuesto: resumen de renglones + renglones con cantidades y precios unitarios. */
export const buildBudgetDocument = (
  records: ModuleRecord[],
  projectLabel = 'Consolidado',
): ReportDocument => {
  const items = records.map((record) => {
    const quantity = fieldNumber(record, 'quantity')
    const unitPrice = fieldNumber(record, 'unitPrice')
    return {
      concept: fieldText(record, 'concept') || 'Sin concepto',
      unit: fieldText(record, 'unit') || '—',
      quantity,
      unitPrice,
      total: quantity * unitPrice,
    }
  })

  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)
  const totalCost = items.reduce((sum, item) => sum + item.total, 0)

  // Resumen por unidad de medida (p. ej. m², m³, pieza).
  const byUnit = new Map<string, number>()
  for (const item of items) {
    byUnit.set(item.unit, (byUnit.get(item.unit) ?? 0) + item.quantity)
  }

  const summary: ReportSummaryItem[] = [
    { label: 'Renglones', value: formatNumber(items.length) },
    { label: 'Cantidad total', value: formatNumber(totalQuantity) },
    { label: 'Costo total', value: money(totalCost) },
  ]

  return {
    title: 'Presupuesto / APU',
    subtitle: `Resumen de renglones y análisis de precios unitarios · ${projectLabel}`,
    summary,
    table: {
      headers: ['#', 'Concepto', 'Unidad', 'Cantidad', 'Precio unitario', 'Total'],
      rows: items.map((item, index) => [
        index + 1,
        item.concept,
        item.unit,
        formatNumber(item.quantity),
        money(item.unitPrice),
        money(item.total),
      ]),
    },
    totals: [
      { label: 'Total', value: money(totalCost) },
    ],
  }
}

/** Informe de gastos: totales por proyecto y estado. */
export const buildExpenseReport = (records: ModuleRecord[]): ReportDocument => {
  const items = records.map((record) => ({
    concept: fieldText(record, 'concept') || 'Sin concepto',
    project: fieldText(record, 'project') || 'Sin proyecto',
    date: fieldDate(record, 'date'),
    amount: fieldNumber(record, 'amount'),
    status: recordStatus(record),
  }))

  const total = items.reduce((sum, item) => sum + item.amount, 0)
  const byProject = new Map<string, number>()
  const byStatus = new Map<string, number>()
  for (const item of items) {
    byProject.set(item.project, (byProject.get(item.project) ?? 0) + item.amount)
    byStatus.set(item.status, (byStatus.get(item.status) ?? 0) + item.amount)
  }

  const summary: ReportSummaryItem[] = [
    { label: 'Total gastos', value: money(total) },
    { label: 'Registros', value: formatNumber(items.length) },
    { label: 'Proyectos', value: formatNumber(byProject.size) },
  ]

  return {
    title: 'Informe de gastos',
    subtitle: 'Detalle de gastos por proyecto, fecha y estado',
    summary,
    table: {
      headers: ['Concepto', 'Proyecto', 'Fecha', 'Monto', 'Estado'],
      rows: items.map((item) => [
        item.concept,
        item.project,
        item.date ? formatDate(item.date) : '—',
        money(item.amount),
        item.status,
      ]),
    },
    totals: [{ label: 'Total', value: money(total) }],
  }
}

/** Informe de ingresos: facturas FEL emitidas y su estado. */
export const buildIncomeReport = (records: ModuleRecord[]): ReportDocument => {
  const items = records.map((record) => ({
    number: fieldText(record, 'number') || 'S/N',
    client: fieldText(record, 'client') || 'Sin cliente',
    date: fieldDate(record, 'issueDate'),
    amount: fieldNumber(record, 'amount'),
    status: recordStatus(record),
  }))

  const total = items.reduce((sum, item) => sum + item.amount, 0)
  const byStatus = new Map<string, number>()
  for (const item of items) {
    byStatus.set(item.status, (byStatus.get(item.status) ?? 0) + item.amount)
  }

  const summary: ReportSummaryItem[] = [
    { label: 'Total ingresos', value: money(total) },
    { label: 'Facturas', value: formatNumber(items.length) },
    ...[...byStatus.entries()].map(([status, amount]) => ({ label: status, value: money(amount) })),
  ]

  return {
    title: 'Informe de ingresos',
    subtitle: 'Facturación FEL y estado de cobro',
    summary,
    table: {
      headers: ['Número', 'Cliente', 'Emisión', 'Total', 'Estado'],
      rows: items.map((item) => [
        item.number,
        item.client,
        item.date ? formatDate(item.date) : '—',
        money(item.amount),
        item.status,
      ]),
    },
    totals: [{ label: 'Total', value: money(total) }],
  }
}

/** Documento tabular genérico para cualquier módulo con formulario. */
export const buildGenericDocument = (
  records: ModuleRecord[],
  form: ModuleForm,
  title: string,
): ReportDocument => {
  const headers = ['#', ...form.fields.map((field) => field.label)]
  const rows: CsvValue[][] = records.map((record, index) => [
    index + 1,
    ...form.fields.map((field) => {
      const value = fieldText(record, field.key)
      if (field.type === 'number') return formatNumber(fieldNumber(record, field.key))
      if (field.type === 'date' && value) return formatDate(value)
      return value || '—'
    }),
  ])

  return {
    title,
    subtitle: `${records.length} registro(s) exportado(s)`,
    summary: [{ label: 'Registros', value: formatNumber(records.length) }],
    table: { headers, rows },
    totals: [],
  }
}