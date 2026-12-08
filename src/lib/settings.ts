/**
 * Company settings persistence.
 * Stores company info, currency, exchange rate, and other preferences.
 */

export interface CompanySettings {
  name: string
  currency: 'GTQ' | 'USD'
  exchangeRate: number
  phone: string
  address?: string
  email?: string
  nit?: string
  logo?: string // base64 or URL
  updatedAt: string
}

const SETTINGS_KEY = 'wmconstruapp:company-settings'
const DEFAULT_SETTINGS: CompanySettings = {
  name: 'wmconstruapp',
  currency: 'GTQ',
  exchangeRate: 7.8,
  phone: '',
  address: '',
  email: '',
  nit: '',
  logo: '',
  updatedAt: new Date().toISOString(),
}

/**
 * Loads company settings from localStorage.
 */
export const loadCompanySettings = (): CompanySettings => {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return DEFAULT_SETTINGS
  }
}

/**
 * Saves company settings to localStorage.
 */
export const saveCompanySettings = (settings: Partial<CompanySettings>): CompanySettings => {
  const current = loadCompanySettings()
  const updated: CompanySettings = {
    ...current,
    ...settings,
    updatedAt: new Date().toISOString(),
  }
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated))
  } catch {
    // Ignore quota errors
  }
  return updated
}

/**
 * Resets company settings to defaults.
 */
export const resetCompanySettings = (): CompanySettings => {
  try {
    localStorage.removeItem(SETTINGS_KEY)
  } catch {
    // Ignore
  }
  return DEFAULT_SETTINGS
}

/**
 * Formats currency based on company settings.
 */
export const formatCurrencyWithSettings = (value: number, settings?: CompanySettings): string => {
  const s = settings || loadCompanySettings()
  const currency = s.currency === 'USD' ? 'USD' : 'GTQ'
  return new Intl.NumberFormat('es-GT', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
  }).format(value)
}

/**
 * Converts amount between currencies using company exchange rate.
 */
export const convertCurrency = (amount: number, from: 'GTQ' | 'USD', to: 'GTQ' | 'USD', rate?: number): number => {
  if (from === to) return amount
  const r = rate || loadCompanySettings().exchangeRate
  if (from === 'GTQ' && to === 'USD') return amount / r
  if (from === 'USD' && to === 'GTQ') return amount * r
  return amount
}

/**
 * Hook for using company settings in React components.
 */
import { useState, useEffect, useCallback } from 'react'

export const useCompanySettings = (): [CompanySettings, (patch: Partial<CompanySettings>) => CompanySettings, () => CompanySettings] => {
  const [settings, setSettings] = useState<CompanySettings>(() => loadCompanySettings())

  const updateSettings = useCallback((patch: Partial<CompanySettings>) => {
    const updated = saveCompanySettings(patch)
    setSettings(updated)
    return updated
  }, [])

  const reset = useCallback(() => {
    const updated = resetCompanySettings()
    setSettings(updated)
    return updated
  }, [])

  // Listen for changes from other tabs
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === SETTINGS_KEY) {
        setSettings(loadCompanySettings())
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  return [settings, updateSettings, reset]
}