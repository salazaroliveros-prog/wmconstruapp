/**
 * Utilidades para almacenamiento de archivos como Base64 en Firestore/localStorage.
 * Diseñado para plan Spark (sin Firebase Storage).
 * 
 * Limitaciones:
 * - Firestore: 1 MB por documento (Base64 ~33% más grande que binario)
 * - Recomendado: imágenes < 750 KB originales, comprimir antes de subir
 * - Para archivos grandes: considerar servicio externo (Imgur, Cloudinary, etc.)
 */

export interface Base64File {
  /** Nombre original del archivo */
  name: string
  /** Tipo MIME (image/jpeg, image/png, application/pdf, etc.) */
  type: string
  /** Tamaño original en bytes */
  size: number
  /** Contenido en Base64 (sin prefix data:) */
  base64: string
  /** Timestamp de subida */
  uploadedAt: string
  /** ID del módulo propietario (para organización) */
  moduleId?: string
  /** ID del registro asociado (opcional) */
  recordId?: string
}

/** Límite seguro para Base64 en Firestore (1 MB doc - metadata) */
export const MAX_BASE64_SIZE = 900_000 // ~900 KB Base64 = ~675 KB original

/** Tipos MIME permitidos para plan Spark (conservadores) */
export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
] as const

/** Convierte un File a Base64File */
export const fileToBase64 = (file: File): Promise<Base64File> => {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_MIME_TYPES.includes(file.type as typeof ALLOWED_MIME_TYPES[number])) {
      reject(new Error(`Tipo de archivo no permitido: ${file.type}. Permitidos: ${ALLOWED_MIME_TYPES.join(', ')}`))
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      // Remover prefix "data:type;base64,"
      const base64 = result.split(',')[1] || result
      const base64Size = Math.round((base64.length * 3) / 4) // Tamaño aproximado en bytes
      
      if (base64Size > MAX_BASE64_SIZE) {
        reject(new Error(`Archivo demasiado grande: ${formatBytes(base64Size)} (máx: ${formatBytes(MAX_BASE64_SIZE)} Base64). Comprime la imagen o usa un archivo más pequeño.`))
        return
      }

      resolve({
        name: file.name,
        type: file.type,
        size: file.size,
        base64,
        uploadedAt: new Date().toISOString(),
      })
    }
    reader.onerror = () => reject(new Error('Error al leer el archivo'))
    reader.readAsDataURL(file)
  })
}

/** Valida un Base64File antes de guardar */
export const validateBase64File = (file: Base64File): { valid: boolean; error?: string } => {
  if (!file.base64 || file.base64.length === 0) {
    return { valid: false, error: 'Contenido Base64 vacío' }
  }
  if (!ALLOWED_MIME_TYPES.includes(file.type as typeof ALLOWED_MIME_TYPES[number])) {
    return { valid: false, error: `Tipo no permitido: ${file.type}` }
  }
  const approxSize = Math.round((file.base64.length * 3) / 4)
  if (approxSize > MAX_BASE64_SIZE) {
    return { valid: false, error: `Base64 excede límite: ${formatBytes(approxSize)}` }
  }
  return { valid: true }
}

/** Genera un data URL para preview/descarga */
export const base64ToDataUrl = (file: Base64File): string => {
  return `data:${file.type};base64,${file.base64}`
}

/** Descarga un archivo Base64 en el navegador */
export const downloadBase64File = (file: Base64File): void => {
  const link = document.createElement('a')
  link.href = base64ToDataUrl(file)
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

/** Formatea bytes a string legible */
export const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

/** Comprime una imagen (canvas) antes de convertir a Base64 */
export const compressImage = (
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number } = {}
): Promise<File> => {
  const { maxWidth = 1920, maxHeight = 1080, quality = 0.8 } = options
  
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      resolve(file) // No comprimir no-imágenes
      return
    }

    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      
      let { width, height } = img
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height)
        width *= ratio
        height *= ratio
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('No se pudo crear contexto canvas'))
        return
      }
      ctx.drawImage(img, 0, 0, width, height)
      
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Error al comprimir imagen'))
            return
          }
          const compressedFile = new File([blob], file.name, {
            type: file.type,
            lastModified: Date.now(),
          })
          resolve(compressedFile)
        },
        file.type,
        quality
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Error al cargar imagen para compresión'))
    }
    img.src = url
  })
}