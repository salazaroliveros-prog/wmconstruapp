import { useMemo } from 'react'
import { useAllModuleRecords } from './useAllModuleRecords'
import { exportCategories } from '../domain/exportCatalog'
import { downloadCsv, downloadJson, printDocument } from '../lib/export'
import { formatNumber } from '../lib/format'

interface ExportCenterProps {
  userId: string
}

/**
 * Centro de exportación de informes.
 * Permite exportar cada categoría a CSV, JSON o PDF (impresión con membrete).
 */
export default function ExportCenter({ userId }: ExportCenterProps) {
  const byModule = useAllModuleRecords(userId)

  const categories = useMemo(
    () =>
      exportCategories.map((category) => {
        const records = byModule[category.moduleId] ?? []
        return { category, count: records.length, records }
      }),
    [byModule],
  )

  const handleCsv = (categoryId: string) => {
    const entry = categories.find((item) => item.category.id === categoryId)
    if (!entry) return
    const doc = entry.category.build(entry.records)
    downloadCsv(`wmconstruapp-${categoryId}`, doc.table.headers, doc.table.rows)
  }

  const handleJson = (categoryId: string) => {
    const entry = categories.find((item) => item.category.id === categoryId)
    if (!entry) return
    const doc = entry.category.build(entry.records)
    downloadJson(`wmconstruapp-${categoryId}`, doc)
  }

  const handlePdf = (categoryId: string) => {
    const entry = categories.find((item) => item.category.id === categoryId)
    if (!entry) return
    const doc = entry.category.build(entry.records)
    printDocument({
      title: doc.title,
      subtitle: doc.subtitle,
      summary: doc.summary,
      table: doc.table,
      totals: doc.totals,
    })
  }

  return (
    <section className="export-center" aria-labelledby="export-center-title">
      <div className="module-section-heading">
        <div>
          <p className="eyebrow">Exportación</p>
          <h3 id="export-center-title">Centro de informes</h3>
        </div>
        <span className="module-user">CSV · JSON · PDF</span>
      </div>
      <p className="module-sync-note">
        Genera documentos con membrete a partir de los datos locales de cada módulo. CSV para hojas de cálculo,
        JSON para integraciones y PDF mediante impresión (Guardar como PDF).
      </p>

      <div className="export-grid">
        {categories.map(({ category, count }) => (
          <article className="export-card" key={category.id}>
            <div className="export-card-head">
              <span className="export-icon" aria-hidden="true">{category.icon}</span>
              <div>
                <h4>{category.label}</h4>
                <span className="export-count">{formatNumber(count)} registro(s)</span>
              </div>
            </div>
            <p className="export-desc">{category.description}</p>
            <div className="export-actions">
              <button type="button" className="btn-secondary" onClick={() => handleCsv(category.id)}>
                CSV
              </button>
              <button type="button" className="btn-secondary" onClick={() => handleJson(category.id)}>
                JSON
              </button>
              <button type="button" className="module-save-button" onClick={() => handlePdf(category.id)}>
                PDF
              </button>
            </div>
          </article>
        ))}
      </div>
      <p className="export-footnote">
        Sugerencia: el nombre de archivo se genera automáticamente (p. ej. <code>wmconstruapp-presupuesto.csv</code>).
      </p>
    </section>
  )
}