import { useRef, useState } from 'react'
import {
  fileToBase64,
  base64ToDataUrl,
  formatBytes,
  compressImage,
  ALLOWED_MIME_TYPES,
  type Base64File,
} from '../lib/base64Storage'

interface Base64FileInputProps {
  onFileReady: (file: Base64File) => void
  accept?: string
  multiple?: boolean
  maxSizeMB?: number
  label?: string
}

/**
 * Componente de input de archivo con preview y compresión automática.
 * Convierte archivos a Base64 para almacenamiento en Firestore/localStorage (plan Spark).
 * 
 * Uso:
 * ```tsx
 * <Base64FileInput 
 *   onFileReady={(file) => console.log('Archivo listo:', file)}
 *   accept="image/*"
 *   maxSizeMB={5}
 *   label="Subir imagen"
 * />
 * ```
 */
export const Base64FileInput = ({
  onFileReady,
  accept = ALLOWED_MIME_TYPES.join(','),
  multiple = false,
  maxSizeMB = 5,
  label = 'Seleccionar archivo',
}: Base64FileInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<Base64File | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setError(null)
    const file = files[0]

    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`Archivo muy grande: ${formatBytes(file.size)} (máx: ${maxSizeMB} MB)`)
      return
    }

    try {
      // Comprimir imagen si aplica antes de convertir a Base64
      const processedFile = file.type.startsWith('image/') 
        ? await compressImage(file) 
        : file
      
      const base64File = await fileToBase64(processedFile)
      setPreview(base64File)
      onFileReady(base64File)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar archivo')
    }
  }

  const triggerClick = () => inputRef.current?.click()

  const clearPreview = () => {
    setPreview(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="base64-file-input">
      <button type="button" className="btn btn-secondary" onClick={triggerClick}>
        {label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        className="sr-only"
        aria-label={label}
      />
      {preview && (
        <div className="file-preview">
          {preview.type.startsWith('image/') ? (
            <img src={base64ToDataUrl(preview)} alt={preview.name} style={{ maxWidth: '200px', maxHeight: '150px' }} />
          ) : (
            <span>📄 {preview.name} ({formatBytes(preview.size)})</span>
          )}
          <button type="button" className="btn btn-danger btn-sm" onClick={clearPreview}>
            Eliminar
          </button>
        </div>
      )}
      {error && <div className="error-message" style={{ color: 'var(--color-error)', marginTop: '0.5rem' }}>{error}</div>}
    </div>
  )
}