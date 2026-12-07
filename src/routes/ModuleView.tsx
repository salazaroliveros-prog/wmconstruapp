import { useEffect, useMemo, useState, type FormEvent } from 'react'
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

interface ModuleViewProps {
  module: AppModule
  userId: string
  userLabel: string
}

const createRecordFields = (fields: ModuleField[]) =>
  Object.fromEntries(fields.map((field) => [field.key, '']))

export default function ModuleView({ module, userId, userLabel }: ModuleViewProps) {
  const form = moduleForms[module.id]
  const remoteReady = isFirebaseConfigured()
  const { records, save } = useLocalModuleRecords(userId, module.id)
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>(form ? createRecordFields(form.fields) : {})
  const [saveError, setSaveError] = useState('')
  const [loadedModuleId, setLoadedModuleId] = useState(module.id)

  // Al cambiar de módulo, adapta el borrador tras el render:
  // conserva los valores de los campos compartidos con el nuevo formulario y
  // agrega los campos nuevos como '' (evita `undefined` en campos numéricos).
  useEffect(() => {
    setLoadedModuleId(module.id)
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
    if (!normalizedQuery) return records
    return records.filter((record) =>
      Object.values(record.fields).some((value) => value.toLowerCase().includes(normalizedQuery)),
    )
  }, [query, records])

  const titleField = form?.titleField

  const resetForm = () => {
    setEditingId(null)
    setDraft(form ? createRecordFields(form.fields) : {})
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form) return

    const requiredMissing = form.fields.some((field) => field.required !== false && draft[field.key]?.trim() === '')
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
      createdAt: editingId ? records.find((record) => record.id === editingId)?.createdAt ?? now : now,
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

  const handleExportCsv = () => {
    if (!form) return
    const doc = buildGenericDocument(records, form, `Informe de ${module.label}`)
    downloadCsv(`wmconstruapp-${module.id}`, doc.table.headers, doc.table.rows)
    pushNotification({ type: 'success', title: 'CSV exportado', message: `${module.label} listo para descargar.` })
  }

  return (
    <div className="module-page">
      {module.id === 'reports' && (
        <div className="report-letterhead">
          <Logo />
          <div className="letterhead-brand">
            <strong>wmconstruapp</strong>
            <span>Informe de obra</span>
          </div>
          <div className="letterhead-meta">
            <strong>{userLabel}</strong>
            {new Date().toLocaleDateString('es-GT')}
          </div>
        </div>
      )}
      <header className="module-page-header">
        <div>
          <p className="header-kicker">{module.group} / Módulo</p>
          <h1 id="route-heading" tabIndex={-1}>{module.title}</h1>
          <p>{module.description}</p>
        </div>
        <span className="module-state"><span aria-hidden="true" />{module.hasLocalForm ? (remoteReady ? 'Datos remotos activos' : 'Datos locales activos') : 'Datos por integrar'}</span>
      </header>

      {module.id === 'reports' && (
        <div className="report-actions">
          <button type="button" className="module-save-button" onClick={() => window.print()}>
            Imprimir / Exportar PDF
          </button>
        </div>
      )}

      {module.id === 'reports' && <ExportCenter userId={userId} />}

      {module.id === 'ai' && <AiWorkspace userId={userId} />}

      {module.id === 'settings' && (
        <section className="settings-appearance">
          <div className="settings-appearance-card glass">
            <div>
              <p className="eyebrow">Identidad visual</p>
              <h2>Personalización Visual y Cristal</h2>
              <p>Ajusta desenfoque, transparencia, paleta, tipografía y efectos en tiempo real.</p>
            </div>
            <button
              type="button"
              className="module-save-button"
              onClick={() => window.dispatchEvent(new Event(APPEARANCE_OPEN_EVENT))}
            >
              Abrir personalización
            </button>
          </div>
        </section>
      )}

      <section className="module-capabilities" aria-labelledby="module-capabilities-title">
        <div className="module-section-heading">
          <div>
            <p className="eyebrow">Áreas de trabajo</p>
            <h3 id="module-capabilities-title">Funciones del módulo</h3>
          </div>
          <span className="module-user">{userLabel}</span>
        </div>
        <ul>
          {module.capabilities.map((capability, index) => (
            <li key={capability}>
              <span className="capability-index">{String(index + 1).padStart(2, '0')}</span>
              <span>{capability}</span>
              <span className="capability-state">{module.hasLocalForm ? 'Disponible localmente' : 'Pendiente de integración'}</span>
            </li>
          ))}
        </ul>
      </section>

      {module.hasLocalForm ? (
        <section className="module-crud" aria-labelledby="module-data-title">
          <div className="module-crud-heading">
            <div>
              <p className="eyebrow">Datos locales</p>
              <h3 id="module-data-title">Gestión de {form.recordName}</h3>
            </div>
            <div className="module-crud-tools">
              {editingId && <span className="module-editing">Editando registro</span>}
              <button
                type="button"
                className="btn-secondary module-export-button"
                onClick={handleExportCsv}
                disabled={records.length === 0}
              >
                Exportar CSV
              </button>
            </div>
          </div>

          <p className="module-sync-note">Este espacio se guarda únicamente en este navegador y usuario. Funciona sin servicios externos ni sincronización remota.</p>

          <form className="module-form" onSubmit={handleSubmit} noValidate>
            <div className="module-form-grid">
              {form.fields.map((field) => {
                const fieldValue = draft[field.key] ?? ''
                if (field.type === 'select') {
                  return (
                    <label key={field.key} className="module-field">
                      <span>{field.label}</span>
                      <select
                        value={fieldValue}
                        onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                        required
                      >
                        <option value="">Seleccionar...</option>
                        {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
                      </select>
                    </label>
                  )
                }

                if (field.type === 'textarea') {
                  return (
                    <label key={field.key} className="module-field module-field-wide">
                      <span>{field.label}</span>
                      <textarea
                        value={fieldValue}
                        onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                        required
                        rows={4}
                      />
                    </label>
                  )
                }

                return (
                  <label key={field.key} className="module-field">
                    <span>{field.label}</span>
                    <input
                      type={field.type}
                      value={fieldValue}
                      onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                      required
                      min={field.type === 'number' ? 0 : undefined}
                      max={field.key === 'progress' ? 100 : undefined}
                    />
                  </label>
                )
              })}
            </div>

            {saveError && <p className="module-save-error" role="alert">{saveError}</p>}

            <div className="module-form-actions">
              <button type="submit" className="module-save-button">{editingId ? 'Guardar cambios' : `Crear ${form.recordName}`}</button>
              {editingId && <button type="button" className="module-cancel-button" onClick={resetForm}>Cancelar edición</button>}
            </div>
          </form>

          <div className="module-records">
            <label className="module-search">
              <span>Buscar registros</span>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Buscar ${form.recordName}...`} />
            </label>

            {filteredRecords.length === 0 ? (
              <div className="module-empty-records">
                <span aria-hidden="true">{module.label.slice(0, 1)}</span>
                <div>
                  <h4>{module.emptyTitle}</h4>
                  <p>{query ? 'No hay coincidencias con tu búsqueda.' : module.emptyDescription}</p>
                </div>
              </div>
            ) : (
              <div className="module-record-grid">
                {filteredRecords.map((record) => (
                  <article className="module-record" key={record.id}>
                    <div className="module-record-heading">
                      <div>
                        <p>{form.recordName}</p>
                        <h4>{titleField ? record.fields[titleField] || 'Sin nombre' : 'Registro'}</h4>
                      </div>
                      <span>{record.fields.status || 'Local'}</span>
                    </div>
                    <dl>
                      {form.fields.map((field) => (
                        <div key={field.key}>
                          <dt>{field.label}</dt>
                          <dd>{record.fields[field.key] || '—'}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="module-record-actions">
                      <button type="button" onClick={() => startEditing(record)}>Editar</button>
                      <button
                        type="button"
                        className="module-delete-button"
                        onClick={() => {
                          if (window.confirm(`¿Eliminar este ${form.recordName}?`)) deleteRecord(record.id)
                        }}
                      >Eliminar</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="module-empty" aria-labelledby="module-empty-title">
          <span className="module-empty-mark" aria-hidden="true">{module.label.slice(0, 1)}</span>
          <div>
            <p className="eyebrow">Estado de datos</p>
            <h3 id="module-empty-title">{module.emptyTitle}</h3>
            <p>{module.emptyDescription}</p>
          </div>
        </section>
      )}
    </div>
  )
}
