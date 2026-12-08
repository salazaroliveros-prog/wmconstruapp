import { useMemo, useState } from 'react'
import { useAllModuleRecords } from './useAllModuleRecords'
import { exportCategories } from '../domain/exportCatalog'
import { downloadCsv, downloadJson, printDocument } from '../lib/export'
import { createBackup, downloadBackup, pickBackupFile, parseBackupFile, restoreFromFile } from '../lib/backup'
import { formatNumber } from '../lib/format'
import { pushNotification } from '../lib/notifications'

interface ExportCenterProps {
  userId: string
}

/**
 * Centro de exportación de informes.
 * Permite exportar cada categoría a CSV, JSON o PDF (impresión con membrete).
 */
export default function ExportCenter({ userId }: ExportCenterProps) {
  const byModule = useAllModuleRecords(userId)
  const [restoring, setRestoring] = useState(false)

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

  const handleBackup = async () => {
    try {
      const backup = await createBackup(userId)
      downloadBackup(backup)
      pushNotification({
        type: 'success',
        title: 'Backup completado',
        message: `${backup.metadata.totalRecords} registros en ${backup.metadata.modulesCount} módulos guardados.`,
      })
    } catch (error) {
      pushNotification({
        type: 'error',
        title: 'Error en backup',
        message: error instanceof Error ? error.message : 'No se pudo crear el backup',
      })
    }
  }

  const handleRestore = async () => {
    setRestoring(true)
    try {
      const backupFile = await pickBackupFile()
      const backup = await parseBackupFile(backupFile)
      await restoreFromFile(userId, backup, { mode: 'local' })
      // Trigger reload
      window.dispatchEvent(new Event('wmconstruapp:records-change'))
    } catch (error) {
      if (error instanceof Error && error.message !== 'Cancelado') {
        pushNotification({
          type: 'error',
          title: 'Error en restauración',
          message: error.message,
        })
      }
    } finally {
      setRestoring(false)
    }
  }

  const totalRecords = categories.reduce((sum, c) => sum + c.count, 0)

  return (
    <section className="export-center" aria-labelledby="export-center-title">
      <div className="module-section-heading">
        <div>
          <p className="eyebrow">Exportación</p>
          <h3 id="export-center-title">Centro de informes</h3>
        </div>
        <span className="module-user">CSV · JSON · PDF · Backup</span>
      </div>
      <p className="module-sync-note">
        Genera documentos con membrete a partir de los datos locales de cada módulo. CSV para hojas de cálculo,
        JSON para integraciones y PDF mediante impresión (Guardar como PDF).
      </p>

      {/* Backup/Restore Section */}
      <div className="backup-section glass-subtle" style={{ marginBottom: 'var(--space-4)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
          <div>
            <h4 style={{ margin: '0 0 var(--space-1)', fontSize: 'var(--text-base)', fontWeight: 700 }}>💾 Backup / Restauración completa</h4>
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
              {totalRecords} registros totales en {categories.filter(c => c.count > 0).length} módulos con datos
            </p>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button type="button" className="btn-secondary" onClick={handleBackup} disabled={totalRecords === 0}>
              💾 Crear Backup (JSON)
            </button>
            <button type="button" className="btn-primary" onClick={handleRestore} disabled={restoring}>
              {restoring ? '⏳ Restaurando...' : '📥 Restaurar desde archivo'}
            </button>
          </div>
        </div>
        <details style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
          <summary style={{ cursor: 'pointer', marginBottom: 'var(--space-1)' }}>Más información</summary>
          <ul style={{ margin: 0, paddingLeft: 'var(--space-4)' }}>
            <li>El backup incluye todos los módulos con datos (proyectos, presupuestos, gastos, cronograma, etc.)</li>
            <li>El archivo JSON se puede guardar en tu computadora o nube para respaldo</li>
            <li>Al restaurar, se sobrescriben los datos actuales con los del backup</li>
            <li>Funciona en modo local y sincroniza con Firebase si está configurado</li>
          </ul>
        </details>
      </div>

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