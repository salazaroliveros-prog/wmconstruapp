import { useMemo, useState, useRef, type ReactNode, type CSSProperties, type ChangeEvent } from 'react'

export interface Column<T> {
  key: string
  header: string
  width?: string | number
  minWidth?: string | number
  align?: 'left' | 'center' | 'right'
  render?: (value: unknown, row: T, index: number) => ReactNode
  sortable?: boolean
  sticky?: boolean
}

export interface DataTableProps<T> {
  data: T[]
  columns: Column<T>[]
  keyField: keyof T | string
  emptyMessage?: string
  emptyIcon?: ReactNode
  sortable?: boolean
  defaultSortKey?: string
  defaultSortDir?: 'asc' | 'desc'
  onSort?: (key: string, dir: 'asc' | 'desc') => void
  onRowClick?: (row: T, index: number) => void
  selectedKeys?: (string | number)[]
  onSelectionChange?: (keys: (string | number)[]) => void
  maxHeight?: string | number
  stickyHeader?: boolean
  density?: 'comfortable' | 'compact'
  showRowNumbers?: boolean
  rowNumberLabel?: string
  className?: string
  style?: CSSProperties
}

/**
 * Tabla de datos densa, accesible y con ordenamiento/selección.
 * - Encabezado sticky opcional
 * - Densidad comfortable (12px padding) / compact (8px padding)
 * - Selección múltiple con checkbox
 * - Ordenamiento por columna
 * - Virtualización simple via maxHeight + overflow
 */
export default function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  keyField,
  emptyMessage = 'No hay datos disponibles',
  emptyIcon,
  sortable = true,
  defaultSortKey,
  defaultSortDir = 'asc',
  onSort,
  onRowClick,
  selectedKeys = [],
  onSelectionChange,
  maxHeight = 400,
  stickyHeader = true,
  density = 'comfortable',
  showRowNumbers = false,
  rowNumberLabel = '#',
  className = '',
  style,
}: DataTableProps<T>) {
  const [sortConfig, setSortConfig] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(
    defaultSortKey ? { key: defaultSortKey, dir: defaultSortDir } : null,
  )
  const [selection, setSelection] = useState<Set<string | number>>(
    onSelectionChange ? new Set(selectedKeys) : new Set(),
  )
  const selectAllRef = useRef<HTMLInputElement>(null)

  const sortedData = useMemo(() => {
    if (!sortConfig) return data
    return [...data].sort((a, b) => {
      const av = a[sortConfig.key]
      const bv = b[sortConfig.key]
      if (av === undefined || av === null) return 1
      if (bv === undefined || bv === null) return -1
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true })
      return sortConfig.dir === 'asc' ? cmp : -cmp
    })
  }, [data, sortConfig])

  const handleSort = (key: string) => {
    if (!sortable) return
    setSortConfig((prev) =>
      prev?.key === key && prev.dir === 'asc'
        ? { key, dir: 'desc' }
        : { key, dir: 'asc' },
    )
    onSort?.(key, sortConfig?.key === key && sortConfig.dir === 'asc' ? 'desc' : 'asc')
  }

  const handleSelectionChange = (key: string | number, checked: boolean) => {
    const next = new Set(selection)
    if (checked) next.add(key)
    else next.delete(key)
    setSelection(next)
    onSelectionChange?.(Array.from(next))
  }

  const handleSelectAll = (checked: boolean) => {
    const keys = sortedData.map((row) => String(row[keyField])) as (string | number)[]
    const next = checked ? new Set(keys) : new Set<string | number>()
    setSelection(next)
    onSelectionChange?.(Array.from(next))
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = false
    }
  }

  const isSelected = (key: string | number) => selection.has(key)
  const allSelected = sortedData.length > 0 && sortedData.every((row) => selection.has(String(row[keyField])))
  const someSelected = sortedData.length > 0 && sortedData.some((row) => selection.has(String(row[keyField])))

  const padding = density === 'compact' ? 'var(--space-2) var(--space-3)' : 'var(--space-2) var(--space-3)'
  const fontSize = density === 'compact' ? 'var(--text-xs)' : 'var(--text-sm)'
  const headerFontSize = density === 'compact' ? 'var(--text-xs)' : 'var(--text-xs)'

  if (data.length === 0) {
    return (
      <div className={`data-table-empty glass-subtle ${className}`} style={{ ...style, padding: 'var(--space-6)', textAlign: 'center', minHeight: 200 }}>
        {emptyIcon && <span style={{ display: 'inline-flex', width: 48, height: 48, borderRadius: '50%', background: 'var(--color-accent-soft)', color: 'var(--color-accent-strong)', fontSize: 'var(--text-xl)', marginBottom: 'var(--space-3)' }}>{emptyIcon}</span>}
        <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className={`data-table-wrapper ${className}`} style={{ ...style, borderRadius: 'var(--radius-lg)', overflow: 'hidden', border: '1px solid var(--glass-border)', background: 'var(--glass-granular), var(--glass-bg)', boxShadow: 'var(--glass-highlight), var(--shadow-xs)', backdropFilter: 'blur(var(--glass-blur)) saturate(140%)' }}>
      <div
        className="data-table-scroll"
        style={{
          maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight,
          overflow: 'auto',
          position: 'relative',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize }} role="grid">
          <thead>
            <tr
              style={{
                position: stickyHeader ? 'sticky' : 'relative',
                top: 0,
                zIndex: 1,
                background: 'var(--color-bg-elevated)',
                borderBottom: '1px solid var(--color-border)',
              }}
            >
              {onSelectionChange && (
                <th
                  style={{
                    padding,
                    textAlign: 'center',
                    borderBottom: '1px solid var(--color-border)',
                    fontSize: headerFontSize,
                    fontWeight: 600,
                    color: 'var(--color-text-muted)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    width: 40,
                    minWidth: 40,
                  }}
                  scope="col"
                >
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    aria-label="Seleccionar todo"
                    style={{ width: 16, height: 16, accentColor: 'var(--color-accent)', cursor: 'pointer' }}
                  />
                </th>
              )}
              {showRowNumbers && (
                <th
                  style={{
                    padding,
                    textAlign: 'center',
                    borderBottom: '1px solid var(--color-border)',
                    fontSize: headerFontSize,
                    fontWeight: 600,
                    color: 'var(--color-text-muted)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    width: 40,
                    minWidth: 40,
                  }}
                  scope="col"
                >
                  {rowNumberLabel}
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  style={{
                    padding,
                    textAlign: col.align || 'left',
                    borderBottom: '1px solid var(--color-border)',
                    fontSize: headerFontSize,
                    fontWeight: 600,
                    color: 'var(--color-text-muted)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    whiteSpace: 'nowrap',
                    width: col.width,
                    minWidth: col.minWidth,
                    cursor: col.sortable && sortable ? 'pointer' : 'default',
                    userSelect: 'none',
                    background: col.sticky ? 'var(--color-bg-elevated)' : undefined,
                    position: col.sticky ? 'sticky' : undefined,
                    left: col.sticky ? 0 : undefined,
                    zIndex: col.sticky ? 2 : undefined,
                  }}
                  onClick={() => col.sortable && sortable && handleSort(col.key)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', justifyContent: col.align === 'center' ? 'center' : col.align === 'right' ? 'flex-end' : 'flex-start' }}>
                    {col.header}
                    {col.sortable && sortable && sortConfig?.key === col.key && (
                      <span style={{ fontSize: '0.7em', color: 'var(--color-accent)' }}>
                        {sortConfig.dir === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedData.map((row, rowIndex) => {
              const rowKey = String(row[keyField])
              const isRowSelected = isSelected(rowKey)
              return (
                <tr
                  key={rowKey}
                  style={{
                    transition: 'background var(--duration-fast) var(--ease-fluid)',
                    cursor: onRowClick ? 'pointer' : 'default',
                    background: isRowSelected ? 'var(--color-accent-soft)' : 'transparent',
                  }}
                  onClick={() => onRowClick?.(row, rowIndex)}
                  onDoubleClick={() => onRowClick?.(row, rowIndex)}
                >
                  {onSelectionChange && (
                    <td style={{ padding, textAlign: 'center', borderBottom: '1px solid var(--color-border)' }}>
                      <input
                        type="checkbox"
                        checked={isRowSelected}
                        onChange={(e) => { e.stopPropagation(); handleSelectionChange(rowKey, e.target.checked) }}
                        aria-label={`Seleccionar fila ${rowIndex + 1}`}
                        style={{ width: 16, height: 16, accentColor: 'var(--color-accent)', cursor: 'pointer' }}
                      />
                    </td>
                  )}
                  {showRowNumbers && (
                    <td style={{ padding, textAlign: 'center', borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-subtle)', fontSize: 'var(--text-xs)' }}>
                      {rowIndex + 1}
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      style={{
                        padding,
                        textAlign: col.align || 'left',
                        borderBottom: '1px solid var(--color-border)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: col.width ? undefined : 300,
                      }}
                    >
                      {col.render
                        ? col.render(row[col.key], row, rowIndex)
                        : String(row[col.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}