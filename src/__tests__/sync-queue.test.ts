import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { ColaOfflineCampo, colaOfflineCampo } from '../domain/offline/sync-queue'
import type { OperacionOffline } from '../domain/entities'

const limpiarCola = () => {
  localStorage.removeItem('wmconstruapp:offline-sync-queue')
  ;(colaOfflineCampo as any).operaciones = []
  ;(colaOfflineCampo as any).listeners = []
}

describe('domain/offline/sync-queue', () => {
  beforeEach(() => {
    limpiarCola()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    limpiarCola()
  })

  it('encolar agrega una operación con estado PENDIENTE_SYNC y la persiste en localStorage', () => {
    const op = colaOfflineCampo.encolar({
      tipo_operacion: 'COMPRA_RENGLON',
      entidad_id: 'compra-01',
      entidad_tipo: 'compra',
      accion: 'CREATE',
      payload: { monto: 100 },
    })

    expect(op.estado).toBe('PENDIENTE_SYNC')
    expect(op.reintentos).toBe(0)
    expect(op.id).toMatch(/^off-/)
    expect(colaOfflineCampo.obtenerTodas()).toHaveLength(1)
    expect(colaOfflineCampo.pendientesCount).toBe(1)

    const persistido = JSON.parse(localStorage.getItem('wmconstruapp:offline-sync-queue')!) as OperacionOffline[]
    expect(persistido).toHaveLength(1)
    expect(persistido[0].estado).toBe('PENDIENTE_SYNC')
  })

  it('obtenerPendientes y obtenerConError filtran por estado', () => {
    colaOfflineCampo.encolar({
      tipo_operacion: 'ASISTENCIA_DIARIA',
      entidad_id: 'a1',
      entidad_tipo: 'asistencia',
      accion: 'CREATE',
      payload: {},
    })
    colaOfflineCampo.encolar({
      tipo_operacion: 'MOVIMIENTO_FINANCIERO',
      entidad_id: 'm1',
      entidad_tipo: 'movimiento',
      accion: 'CREATE',
      payload: {},
    })

    expect(colaOfflineCampo.obtenerPendientes()).toHaveLength(2)
    expect(colaOfflineCampo.obtenerConError()).toHaveLength(0)

    const pendiente = colaOfflineCampo.obtenerPendientes()[0]
    colaOfflineCampo.marcarError(pendiente.id, 'Error de red')

    expect(colaOfflineCampo.obtenerConError()).toHaveLength(1)
    expect(colaOfflineCampo.obtenerConError()[0].error_ultimo).toBe('Error de red')
    expect(colaOfflineCampo.obtenerConError()[0].reintentos).toBe(1)
  })

  it('marcarSincronizada cambia el estado a SINCRONIZADO', () => {
    const op = colaOfflineCampo.encolar({
      tipo_operacion: 'PROYECTO',
      entidad_id: 'p1',
      entidad_tipo: 'proyecto',
      accion: 'UPDATE',
      payload: {},
    })

    colaOfflineCampo.marcarSincronizada(op.id)

    expect(colaOfflineCampo.obtenerPendientes()).toHaveLength(0)
    expect(colaOfflineCampo.obtenerTodas()[0].estado).toBe('SINCRONIZADO')
    expect(colaOfflineCampo.obtenerTodas()[0].sincronizado_en).toBeDefined()
  })

  it('eliminar remueve la operación de la cola y del localStorage', () => {
    const op = colaOfflineCampo.encolar({
      tipo_operacion: 'PERSONAL',
      entidad_id: 'per1',
      entidad_tipo: 'personal',
      accion: 'DELETE',
      payload: {},
    })

    colaOfflineCampo.eliminar(op.id)

    expect(colaOfflineCampo.obtenerTodas()).toHaveLength(0)
    expect(JSON.parse(localStorage.getItem('wmconstruapp:offline-sync-queue')!)).toEqual([])
  })

  it('suscribir recibe notificaciones de cambios en la cola', () => {
    const listener = vi.fn()
    colaOfflineCampo.suscribir(listener)

    colaOfflineCampo.encolar({
      tipo_operacion: 'CONTRATO',
      entidad_id: 'c1',
      entidad_tipo: 'contrato',
      accion: 'CREATE',
      payload: {},
    })

    expect(listener).toHaveBeenCalled()
    expect(listener.mock.calls[0][0]).toHaveLength(1)
  })

  it('procesarCola no hace nada si no hay pendientes ni si ya está sincronizando', async () => {
    const r1 = await colaOfflineCampo.procesarCola()
    expect(r1.total).toBe(0)

    ;(colaOfflineCampo as any).sincronizando = true
    const r2 = await colaOfflineCampo.procesarCola()
    expect(r2.total).toBe(0)
  })
})