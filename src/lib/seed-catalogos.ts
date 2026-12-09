/**
 * seed-catalogos.ts - Carga de catálogos maestros desde samples/catalogos-guatemala.json.
 * Lee el archivo de catálogos y precarga departamentos e insumos en el almacenamiento
 * offline (localStorage + sincronización opcional a Firestore).
 * Los renglones por tipología se devuelven para uso en la generación de presupuestos APU.
 */

import { almacenConstruccionOffline } from '../persistence/construction-store'
import type { Department, Insumo, Tipologia } from '../domain/entities'

const catalogoJsonModule = import.meta.glob('./samples/catalogos-guatemala.json', { eager: true })
const catalogoJson: { default: unknown } = catalogoJsonModule['./samples/catalogos-guatemala.json'] as { default: unknown }

export interface CatalogoRenglon {
  orden_cronologico: number
  fase_constructiva: string
  codigo_renglon: string
  nombre: string
  descripcion_tecnica: string
  unidad_medida: string
  rendimiento_mo_diario: number
  insumos: Array<{
    codigo_insumo: string
    cantidad_unitaria: number
    porcentaje_desperdicio: number
  }>
}

export interface CatalogoTipologia {
  tipologia: Tipologia
  renglones: CatalogoRenglon[]
}

export interface CatalogoGuatemala {
  metadata: {
    version: string
    moneda: string
    simbolo_moneda: string
    descripcion: string
  }
  departamentos: Department[]
  insumos: Insumo[]
  renglones_por_tipologia: Record<string, Array<Omit<CatalogoRenglon, 'tipologia'> & { tipologia?: string }>>
}

/**
 * Carga los catálogos desde el archivo JSON y los guarda en el almacenamiento.
 * Devuelve los departamentos, insumos y renglones por tipología cargados.
 */
export async function cargarCatalogosDesdeJSON(): Promise<{
  departamentos: Department[]
  insumos: Insumo[]
  renglonesPorTipologia: CatalogoTipologia[]
}> {
  const catalogo: CatalogoGuatemala = catalogoJson.default as CatalogoGuatemala

  // Guardar departamentos
  for (const depto of catalogo.departamentos) {
    await almacenConstruccionOffline.guardarDepartamento(depto)
  }

  // Guardar insumos
  for (const insumo of catalogo.insumos) {
    await almacenConstruccionOffline.guardarInsumo({
      ...insumo,
      id: insumo.codigo, // usar código como id
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
  }

  // Construir catálogos de renglones por tipología
  const renglonesPorTipologia: CatalogoTipologia[] = []
  for (const [tipologiaKey, renglones] of Object.entries(catalogo.renglones_por_tipologia)) {
    renglonesPorTipologia.push({
      tipologia: tipologiaKey as Tipologia,
      renglones: renglones.map((r, idx) => ({
        orden_cronologico: r.orden_cronologico,
        fase_constructiva: r.fase_constructiva,
        codigo_renglon: r.codigo_renglon,
        nombre: r.nombre,
        descripcion_tecnica: r.descripcion_tecnica,
        unidad_medida: r.unidad_medida,
        rendimiento_mo_diario: r.rendimiento_mo_diario,
        insumos: r.insumos,
      })),
    })
  }

  return {
    departamentos: catalogo.departamentos,
    insumos: catalogo.insumos,
    renglonesPorTipologia,
  }
}

/**
 * Verifica si ya existen departamentos cargados en el almacenamiento.
 */
export async function yaExistenCatalogos(): Promise<boolean> {
  try {
    const departamentos = await almacenConstruccionOffline.obtenerDepartamentos()
    return departamentos.length > 0
  } catch {
    return false
  }
}
