import { useEffect, useMemo, useState, type FormEvent, type ChangeEvent } from 'react'
import type { AppModule, ModuleField } from './moduleCatalog'
import { moduleForms } from './moduleCatalog'
import { useLocalModuleRecords, type LocalModuleRecord } from './localModuleStore'
import { buildGenericDocument } from '../domain/reports'
import { downloadCsv } from '../lib/export'
import { pushNotification } from '../lib/notifications'
import { APPEARANCE_OPEN_EVENT } from '../lib/events'
import { isFirebaseConfigured } from '../firebase'
import ExportCenter from './ExportCenter'
import AiWorkspace from '../components/AiWorkspace'
import Logo from '../components/Logo'
import { Sparkline, InlineBar, MiniDonut } from '../components/InlineChart'

interface ModuleViewProps {
  module: AppModule
  userId: string
  userLabel: string
}

const createRecordFields = (fields: ModuleField[]) =>
  Object.fromEntries(fields.map((field) => [field.key, '']))

const isEmptyValue = (value: unknown): boolean =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '')

// Iconos por módulo para tarjetas de registro
const MODULE_ICONS: Record<string, string> = {
  projects: '🏗️',
  budgets: '📊',
  quotes: '📋',
  schedule: '📅',
  machinery: '🚜',
  staff: '👷',
  payroll: '💵',
  expenses: '💸',
  invoices: '🧾',
  inventory: '📦',
  reports: '📄',
  ai: '🤖',
  gmail: '📧',
  team: '👥',
  settings: '⚙️',
}

// Iconos por tipo de campo
const FIELD_ICONS: Record<string, string> = {
  text: '📝',
  email: '📧',
  number: '🔢',
  date: '📅',
  select: '📋',
  textarea: '📄',
}

export default function ModuleView({ module, userId, userLabel }: ModuleViewProps) {
  const form = moduleForms[module.id]
  const remoteReady = isFirebaseConfigured()
  const { records, save } = useLocalModuleRecords(userId, module.id)
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>(form ? createRecordFields(form.fields) : {})
  const [saveError, setSaveError] = useState('')
  const [sortConfig, setSortConfig] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null)
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable')
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')
  const [hoveredRecord, setHoveredRecord] = useState<string | null>(null)

  // Al cambiar de módulo, adapta el borrador
  useEffect(() => {
    setEditingId(null)
    setSaveError('')
    setQuery('')
    const currentForm = moduleForms[module.id]
    setDraft((current) =>
      currentForm
        ? Object.fromEntries(currentForm.fields.map((field) => [field.key, current[field.key] ?? '']))
        : {},
    )
  }, [module.id])

  const filteredRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    let result = normalizedQuery
      ? records.filter((record) =>
          Object.values(record.fields).some((value) => value.toLowerCase().includes(normalizedQuery)))
      : records

    if (sortConfig) {
      result = [...result].sort((a, b) => {
        const av = a.fields[sortConfig.key] ?? ''
        const bv = b.fields[sortConfig.key] ?? ''
        const cmp = av < bv ? -1 : av > bv ? 1 : 0
        return sortConfig.dir === 'asc' ? cmp : -cmp
      })
    }
    return result
  }, [query, records, sortConfig])

  const titleField = form?.titleField

  const resetForm = () => {
    setEditingId(null)
    setDraft(form ? createRecordFields(form.fields) : {})
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form) return

    const requiredMissing = form.fields.some((field) =>
      field.required !== false && isEmptyValue(draft[field.key]))
    if (requiredMissing) {
      setSaveError('Completa los campos requeridos antes de guardar.')
      return
    }

    const invalidNumber = form.fields.some((field) => {
      if (field.type !== 'number') return false
      const value = Number(draft[field.key])
      if (!Number.isFinite(value) || value < 0) return true
      if (field.key === 'progress' && value > 100) return true
      return false
    })
    if (invalidNumber) {
      setSaveError('Revisa los montos y porcentajes: no pueden ser negativos y el avance máximo es 100%.')
      return
    }

    const now = new Date().toISOString()
    const nextRecord: LocalModuleRecord = {
      id: editingId ?? globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`,
      createdAt: editingId
        ? records.find((record) => record.id === editingId)?.createdAt ?? now
        : now,
      updatedAt: now,
      fields: draft,
    }

    const nextRecords = editingId
      ? records.map((record) => record.id === editingId ? nextRecord : record)
      : [nextRecord, ...records]

    const saved = await save(nextRecords)
    if (!saved) {
      setSaveError('No se pudo guardar. Revisa el almacenamiento disponible.')
      return
    }

    setSaveError('')
    resetForm()
    pushNotification({
      type: 'success',
      title: editingId ? 'Cambios guardados' : `${form.recordName} creado`,
      message: `Se guardó en ${module.label}.`,
    })
  }

  const handleInputChange = (key: string, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const handleSelectChange = (key: string, event: ChangeEvent<HTMLSelectElement>) => {
    setDraft((current) => ({ ...current, [key]: event.target.value }))
  }

  const startEditing = (record: LocalModuleRecord) => {
    setEditingId(record.id)
    setDraft(record.fields)
    setSaveError('')
  }

  const deleteRecord = async (recordId: string) => {
    const saved = await save(records.filter((record) => record.id !== recordId))
    if (!saved) {
      setSaveError('No se pudo eliminar el registro. Revisa el almacenamiento disponible.')
      return
    }
    if (editingId === recordId) resetForm()
    setSaveError('')
    pushNotification({
      type: 'success',
      title: `${form?.recordName ?? 'Registro'} eliminado`,
      message: `Se eliminó de ${module.label}.`,
    })
  }

  const handleSort = (key: string) => {
    setSortConfig((prev) =>
      prev?.key === key && prev.dir === 'asc'
        ? { key, dir: 'desc' }
        : { key, dir: 'asc' })
  }

  const handleExportCsv = () => {
    if (!form) return
    const doc = buildGenericDocument(records, form, `Informe de ${module.label}`)
    downloadCsv(`wmconstruapp-${module.id}`, doc.table.headers, doc.table.rows)
    pushNotification({ type: 'success', title: 'CSV exportado', message: `${module.label} listo para descargar.` })
  }

  const getStatusText = () =>
    module.hasLocalForm
      ? remoteReady
        ? 'Datos remotos activos'
        : 'Datos locales activos'
      : 'Datos por integrar'

  // Generar datos de sparkline para módulos con datos numéricos
  const recordSparklines = useMemo(() => {
    const sparklines: Record<string, number[]> = {}
    if (!form) return sparklines
    
    filteredRecords.forEach((record) => {
      const numericFields = form.fields.filter(f => f.type === 'number')
      if (numericFields.length > 0) {
        const values = numericFields.map(f => Number(record.fields[f.key]) || 0)
        // Crear una serie temporal simulada basada en los valores actuales
        sparklines[record.id] = Array.from({ length: 8 }, (_, i) => 
          values.reduce((a, b) => a + b, 0) * (0.7 + Math.random() * 0.6)
        )
      }
    })
    return sparklines
  }, [filteredRecords, form])

  // Datos para mini gráficas por módulo
  const moduleChartData = useMemo(() => {
    if (!form || records.length === 0) return null
    
    const numericFields = form.fields.filter(f => f.type === 'number')
    if (numericFields.length === 0) return null

    return numericFields.slice(0, 4).map(field => ({
      label: field.label,
      value: records.reduce((sum, r) => sum + (Number(r.fields[field.key]) || 0), 0),
      color: ['var(--color-accent)', 'var(--color-success)', 'var(--color-warning)', 'var(--color-danger)'][numericFields.indexOf(field) % 4],
    }))
  }, [records, form])

  const renderRecordCards = () => (
    <div className="module-record-grid" style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${density === 'compact' ? '200px' : '240px'}, 1fr))`, gap: 'var(--space-2)' }}>
      {filteredRecords.map((record) => {
        const sparkline = recordSparklines[record.id]
        const isHovered = hoveredRecord === record.id
        
        return (
          <article
            key={record.id}
            className="module-record glass-hover"
            style={{ padding: density === 'compact' ? 'var(--space-2)' : 'var(--space-3)' }}
            onMouseEnter={() => setHoveredRecord(record.id)}
            onMouseLeave={() => setHoveredRecord(null)}
          >
            <div className="module-record-heading" style={{ marginBottom: density === 'compact' ? 'var(--space-1)' : 'var(--space-2)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', marginBottom: '2px' }}>
                  <span aria-hidden="true" style={{ fontSize: 'var(--text-sm)' }}>{MODULE_ICONS[module.id] || '📋'}</span>
                  <p style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>{form.recordName}</p>
                </div>
                <h4 style={{ margin: 0, fontSize: 'var(--text-base)', fontWeight: 700, lineHeight: 'var(--leading-tight)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {titleField ? record.fields[titleField] || 'Sin nombre' : 'Registro'}
                </h4>
              </div>
              <span style={{ flexShrink: 0, padding: '1px var(--space-2)', borderRadius: '999px', fontSize: 'var(--text-xs)', fontWeight: 600, background: 'var(--color-bg-muted)', color: 'var(--color-text-muted)' }}>{record.fields.status || 'Local'}</span>
            </div>
            
            {sparkline && (
              <div style={{ height: 24, marginBottom: 'var(--space-1)', opacity: isHovered ? 1 : 0.5, transition: 'opacity var(--duration-fast) var(--ease-fluid)' }}>
                <Sparkline
                  data={sparkline}
                  color="var(--color-accent)"
                  height={24}
                  showArea={true}
                  showPoints={isHovered}
                />
              </div>
            )}
            
            <dl style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${density === 'compact' ? '90px' : '110px'}, 1fr))`, gap: 'var(--space-1) var(--space-2)', margin: 0 }}>
              {form.fields.map((field) => (
                <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                  <dt style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)', fontWeight: 500 }}>{field.label}</dt>
                  <dd style={{ margin: 0, fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--color-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{record.fields[field.key] || '—'}</dd>
                </div>
              ))}
            </dl>
            <div className="module-record-actions" style={{ display: 'flex', gap: 'var(--space-1)', marginTop: density === 'compact' ? 'var(--space-1)' : 'var(--space-2)', paddingTop: density === 'compact' ? 'var(--space-1)' : 'var(--space-2)', borderTop: '1px solid var(--color-border)' }}>
              <button type="button" onClick={() => startEditing(record)} style={{ flex: 1, padding: 'var(--space-1) var(--space-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)', background: 'var(--glass-granular), var(--glass-bg)', color: 'var(--color-text)', fontSize: 'var(--text-xs)', fontWeight: 600, cursor: 'pointer', transition: 'border-color var(--duration-fast) var(--ease-fluid), background var(--duration-fast) var(--ease-fluid)' }}>Editar</button>
              <button
                type="button"
                className="module-delete-button"
                onClick={() => { if (window.confirm(`¿Eliminar este ${form.recordName}?`)) deleteRecord(record.id) }}
                style={{ flex: 1, padding: 'var(--space-1) var(--space-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-danger-soft)', background: 'var(--glass-granular), var(--glass-bg)', color: 'var(--color-danger)', fontSize: 'var(--text-xs)', fontWeight: 600, cursor: 'pointer', transition: 'border-color var(--duration-fast) var(--ease-fluid), background var(--duration-fast) var(--ease-fluid)' }}
              >Eliminar</button>
            </div>
          </article>
        )
      })}
    </div>
  )

  const renderRecordTable = () => (
    <div style={{ overflowX: 'auto', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)', background: 'var(--glass-granular), var(--glass-bg)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: density === 'compact' ? 'var(--text-xs)' : 'var(--text-sm)' }}>
        <thead>
          <tr style={{ position: 'sticky', top: 0, zIndex: 1, background: 'var(--color-bg-elevated)' }}>
            {form.fields.map((field) => (
              <th
                key={field.key}
                style={{
                  padding: density === 'compact' ? 'var(--space-1) var(--space-2)' : 'var(--space-2) var(--space-3)',
                  textAlign: 'left',
                  borderBottom: '1px solid var(--color-border)',
                  fontSize: 'var(--text-xs)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--color-text-muted)',
                  fontWeight: 600,
                  cursor: 'pointer',
                  userSelect: 'none',
                  whiteSpace: 'nowrap',
                }}
                onClick={() => handleSort(field.key)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                  <span aria-hidden="true" style={{ fontSize: 'var(--text-xs)' }}>{FIELD_ICONS[field.type] || '📝'}</span>
                  {field.label}
                  {sortConfig?.key === field.key && (
                    <span style={{ fontSize: '0.7em', color: 'var(--color-accent)' }}>
                      {sortConfig.dir === 'asc' ? '▲' : '▼'}
                    </span>
                  )}
                </div>
              </th>
            ))}
            <th style={{ padding: density === 'compact' ? 'var(--space-1) var(--space-2)' : 'var(--space-2) var(--space-3)', textAlign: 'center', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {filteredRecords.map((record, rowIndex) => (
            <tr
              key={record.id}
              style={{
                transition: 'background var(--duration-fast) var(--ease-fluid)',
                background: rowIndex % 2 === 0 ? 'transparent' : 'var(--color-bg-muted)',
              }}
            >
              {form.fields.map((field) => (
                <td
                  key={field.key}
                  style={{
                    padding: density === 'compact' ? 'var(--space-1) var(--space-2)' : 'var(--space-2) var(--space-3)',
                    borderBottom: '1px solid var(--color-border)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: 200,
                  }}
                >
                  {record.fields[field.key] || '—'}
                </td>
              ))}
              <td style={{ padding: density === 'compact' ? 'var(--space-1) var(--space-2)' : 'var(--space-2) var(--space-3)', textAlign: 'center', borderBottom: '1px solid var(--color-border)' }}>
                <div style={{ display: 'flex', gap: 'var(--space-1)', justifyContent: 'center' }}>
                  <button type="button" onClick={() => startEditing(record)} style={{ padding: 'var(--space-1) var(--space-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)', background: 'var(--glass-granular), var(--glass-bg)', color: 'var(--color-text)', fontSize: 'var(--text-xs)', fontWeight: 600, cursor: 'pointer' }}>Editar</button>
                  <button
                    type="button"
                    className="module-delete-button"
                    onClick={() => { if (window.confirm(`¿Eliminar este ${form.recordName}?`)) deleteRecord(record.id) }}
                    style={{ padding: 'var(--space-1) var(--space-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-danger-soft)', background: 'var(--glass-granular), var(--glass-bg)', color: 'var(--color-danger)', fontSize: 'var(--text-xs)', fontWeight: 600, cursor: 'pointer' }}
                  >Eliminar</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <div className="module-page">
      {module.id === 'reports' && (
        <div className="report-letterhead glass-subtle" style={{ marginBottom: 'var(--space-4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <Logo style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--color-bg-elevated)', padding: 4, boxShadow: 'var(--shadow-sm)' }} />
            <div className="letterhead-brand">
              <strong style={{ fontSize: 'var(--text-lg)' }}>wmconstruapp</strong>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>Informe de obra</span>
            </div>
          </div>
          <div className="letterhead-meta" style={{ marginTop: 'var(--space-2)', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            <strong>{userLabel}</strong>
            <span style={{ marginLeft: 'var(--space-3)' }}>{new Date().toLocaleDateString('es-GT')}</span>
          </div>
        </div>
      )}

      <header className="module-page-header glass-subtle" style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>{module.group} / Módulo</p>
          <h1 id="route-heading" tabIndex={-1} style={{ fontSize: 'var(--text-2xl)', margin: '0 0 var(--space-1)', fontWeight: 800 }}>{module.title}</h1>
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', lineHeight: 'var(--leading-relaxed)' }}>{module.description}</p>
        </div>
        <span className="module-state status-chip status-neutral" style={{ whiteSpace: 'nowrap' }}>
          <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: module.hasLocalForm ? (remoteReady ? 'var(--color-success)' : 'var(--color-accent)') : 'var(--color-text-muted)' }} />
          {getStatusText()}
        </span>
      </header>

      {module.id === 'reports' && (
        <div className="report-actions" style={{ marginBottom: 'var(--space-4)' }}>
          <button type="button" className="btn-secondary" onClick={() => window.print()}>
            Imprimir / Exportar PDF
          </button>
        </div>
      )}

      {module.id === 'reports' && <ExportCenter userId={userId} />}
      {module.id === 'ai' && <AiWorkspace userId={userId} />}

      {module.id === 'settings' && (
        <section className="settings-appearance" style={{ marginBottom: 'var(--space-4)' }}>
          <div className="settings-appearance-card glass">
            <div>
              <p className="eyebrow">Identidad visual</p>
              <h2 style={{ margin: 'var(--space-1) 0', fontSize: 'var(--text-lg)', fontWeight: 700 }}>Personalización Visual y Cristal</h2>
              <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>Ajusta desenfoque, transparencia, paleta, tipografía y efectos en tiempo real.</p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => window.dispatchEvent(new Event(APPEARANCE_OPEN_EVENT))}
            >
              Abrir personalización
            </button>
          </div>
        </section>
      )}

      {module.hasLocalForm ? (
        <section className="module-crud glass" aria-labelledby="module-data-title">
          <div className="module-crud-heading" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap', marginBottom: 'var(--space-3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <span aria-hidden="true" style={{ fontSize: 'var(--text-xl)' }}>{MODULE_ICONS[module.id] || '📋'}</span>
              <div>
                <p className="eyebrow" style={{ margin: '0 0 var(--space-1)' }}>Datos</p>
                <h3 id="module-data-title" style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700 }}>Gestión de {form.recordName}</h3>
              </div>
            </div>
            <div className="module-crud-tools" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              {editingId && <span className="module-editing status-chip status-warning" style={{ fontSize: 'var(--text-xs)' }}>Editando</span>}
              <button
                type="button"
                className="btn-secondary"
                onClick={handleExportCsv}
                disabled={records.length === 0}
                style={{ fontSize: 'var(--text-xs)', padding: 'var(--space-1) var(--space-3)' }}
              >
                Exportar CSV
              </button>
              <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                <button
                  type="button"
                  className={viewMode === 'cards' ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => setViewMode('cards')}
                  style={{ padding: 'var(--space-1) var(--space-2)', fontSize: 'var(--text-xs)' }}
                  aria-pressed={viewMode === 'cards'}
                >
                  📇 Tarjetas
                </button>
                <button
                  type="button"
                  className={viewMode === 'table' ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => setViewMode('table')}
                  style={{ padding: 'var(--space-1) var(--space-2)', fontSize: 'var(--text-xs)' }}
                  aria-pressed={viewMode === 'table'}
                >
                  📊 Tabla
                </button>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', cursor: 'pointer' }}>
                <input type="checkbox" checked={density === 'compact'} onChange={() => setDensity(d => d === 'compact' ? 'comfortable' : 'compact')} />
                Compacto
              </label>
            </div>
          </div>

          <p className="module-sync-note" style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)', lineHeight: 'var(--leading-snug)' }}>
            Este espacio se guarda únicamente en este navegador y usuario. Funciona sin servicios externos ni sincronización remota.
          </p>

          {/* Mini gráfico de resumen del módulo */}
          {moduleChartData && (
            <div className="module-summary-chart glass-subtle" style={{ marginBottom: 'var(--space-3)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)', background: 'var(--glass-granular), var(--glass-bg)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                <p style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>Resumen del módulo</p>
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}>{records.length} {form.recordName}s</span>
              </div>
              <InlineBar
                data={moduleChartData}
                height={6}
                gap={3}
                showLabels={true}
                showValues={true}
              />
            </div>
          )}

          {/* Formulario compacto y sticky */}
          <form className="module-form" onSubmit={handleSubmit} noValidate>
            <div className="module-form-grid" style={{ gridTemplateColumns: density === 'compact' ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)' }}>
              {form.fields.map((field) => {
                const fieldValue = draft[field.key] ?? ''
                const isWide = field.type === 'textarea' || field.key === 'description' || field.key === 'notes'
                const fieldIcon = FIELD_ICONS[field.type] || '📝'

                const fieldId = `${module.id}-${field.key}`

                if (field.type === 'select') {
                  return (
                    <label key={field.key} className="module-field" htmlFor={fieldId} style={{ gridColumn: isWide ? 'span 2' : density === 'compact' ? 'span 1' : undefined }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                        <span aria-hidden="true" style={{ fontSize: 'var(--text-xs)' }}>{fieldIcon}</span>
                        {field.label}
                      </span>
                      <select
                        id={fieldId}
                        value={fieldValue}
                        onChange={(e) => handleSelectChange(field.key, e)}
                        required={field.required !== false}
                        style={{ padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-elevated)', fontSize: 'var(--text-sm)', minHeight: 38 }}
                      >
                        <option value="">Seleccionar…</option>
                        {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
                      </select>
                    </label>
                  )
                }

                if (field.type === 'textarea') {
                  return (
                    <label key={field.key} className="module-field module-field-wide" htmlFor={fieldId} style={{ gridColumn: 'span 2' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                        <span aria-hidden="true" style={{ fontSize: 'var(--text-xs)' }}>{fieldIcon}</span>
                        {field.label}
                      </span>
                      <textarea
                        id={fieldId}
                        value={fieldValue}
                        onChange={(e) => handleInputChange(field.key, e.target.value)}
                        required={field.required !== false}
                        rows={density === 'compact' ? 3 : 4}
                        style={{ padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-elevated)', fontSize: 'var(--text-sm)', fontFamily: 'inherit', resize: 'vertical', minHeight: density === 'compact' ? 60 : 80 }}
                      />
                    </label>
                  )
                }

                return (
                  <label key={field.key} className="module-field" htmlFor={fieldId}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                      <span aria-hidden="true" style={{ fontSize: 'var(--text-xs)' }}>{fieldIcon}</span>
                      {field.label}
                    </span>
                    <input
                      id={fieldId}
                      type={field.type}
                      value={fieldValue}
                      onChange={(e) => handleInputChange(field.key, e.target.value)}
                      required={field.required !== false}
                      min={field.type === 'number' ? 0 : undefined}
                      max={field.key === 'progress' ? 100 : undefined}
                      step={field.type === 'number' ? 'any' : undefined}
                      style={{ padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-elevated)', fontSize: 'var(--text-sm)', minHeight: 38 }}
                    />
                  </label>
                )
              })}
            </div>

            {saveError && <p className="module-save-error" role="alert" style={{ margin: 'var(--space-2) 0 0', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)', background: 'var(--color-danger-soft)', color: 'var(--color-danger)', border: '1px solid var(--color-danger)', fontSize: 'var(--text-sm)' }}>{saveError}</p>}

            <div className="module-form-actions" style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)', flexWrap: 'wrap' }}>
              <button type="submit" className="btn-primary" style={{ padding: 'var(--space-2) var(--space-4)', fontSize: 'var(--text-sm)' }}>
                {editingId ? 'Guardar cambios' : `Crear ${form.recordName}`}
              </button>
              {editingId && <button type="button" className="btn-secondary" onClick={resetForm} style={{ padding: 'var(--space-2) var(--space-4)', fontSize: 'var(--text-sm)' }}>Cancelar</button>}
            </div>
          </form>

          {/* Registros — grid denso con vista de tarjetas o tabla */}
          <div className="module-records" style={{ marginTop: 'var(--space-4)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-3)', flexWrap: 'wrap' }}>
              <label className="module-search" style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Buscar {form.recordName}s</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Buscar ${form.recordName}…`}
                  style={{ padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-elevated)', fontSize: 'var(--text-sm)' }}
                />
              </label>
              <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                <button
                  type="button"
                  className={sortConfig ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => setSortConfig(null)}
                  style={{ padding: 'var(--space-1) var(--space-3)', fontSize: 'var(--text-xs)' }}
                >
                  Limpiar orden
                </button>
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="module-empty-records glass-subtle" style={{ padding: 'var(--space-6)', textAlign: 'center' }}>
                <span aria-hidden="true" style={{ display: 'inline-flex', width: 48, height: 48, borderRadius: '50%', background: 'var(--color-accent-soft)', color: 'var(--color-accent-strong)', fontSize: 'var(--text-xl)', marginBottom: 'var(--space-3)' }}>{MODULE_ICONS[module.id] || module.label.slice(0, 1)}</span>
                <h4 style={{ margin: '0 0 var(--space-1)', fontSize: 'var(--text-lg)', fontWeight: 700 }}>{module.emptyTitle}</h4>
                <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{query ? 'No hay coincidencias con tu búsqueda.' : module.emptyDescription}</p>
              </div>
            ) : (
              <>
                {viewMode === 'cards' ? renderRecordCards() : renderRecordTable()}
              </>
            )}
          </div>
        </section>
      ) : (
        <section className="module-empty glass-subtle" aria-labelledby="module-empty-title" style={{ padding: 'var(--space-6)', textAlign: 'center' }}>
          <span className="module-empty-mark" aria-hidden="true" style={{ display: 'inline-flex', width: 56, height: 56, borderRadius: '50%', background: 'var(--color-accent-soft)', color: 'var(--color-accent-strong)', fontSize: 'var(--text-2xl)', marginBottom: 'var(--space-3)' }}>{MODULE_ICONS[module.id] || module.label.slice(0, 1)}</span>
          <div>
            <p className="eyebrow" style={{ margin: '0 0 var(--space-1)', fontSize: 'var(--text-xs)', color: 'var(--color-accent-strong)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>Estado de datos</p>
            <h3 id="module-empty-title" style={{ margin: '0 0 var(--space-1)', fontSize: 'var(--text-xl)', fontWeight: 800 }}>{module.emptyTitle}</h3>
            <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', lineHeight: 'var(--leading-relaxed)' }}>{module.emptyDescription}</p>
          </div>
        </section>
      )}
    </div>
  )
}