/**
 * ConfirmDialog - Componente genérico de confirmación de acciones destructivas.
 * Muestra un diálogo modal para confirmar acciones como eliminar registros.
 */

import React from 'react'

interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  type?: 'danger' | 'warning' | 'info'
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  type = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!isOpen) return null

  const typeStyles = {
    danger: {
      icon: '⚠️',
      confirmBg: 'bg-red-600 hover:bg-red-700',
      confirmText: 'text-white',
      border: 'border-red-200',
      bg: 'bg-red-50',
    },
    warning: {
      icon: '⚡',
      confirmBg: 'bg-amber-600 hover:bg-amber-700',
      confirmText: 'text-white',
      border: 'border-amber-200',
      bg: 'bg-amber-50',
    },
    info: {
      icon: 'ℹ️',
      confirmBg: 'bg-blue-600 hover:bg-blue-700',
      confirmText: 'text-white',
      border: 'border-blue-200',
      bg: 'bg-blue-50',
    },
  }

  const style = typeStyles[type]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div className={`relative w-full max-w-md rounded-xl border ${style.border} ${style.bg} p-6 shadow-2xl`}>
        {/* Icon */}
        <div className="mb-4">
          <span className="text-4xl" aria-hidden="true">
            {style.icon}
          </span>
        </div>

        {/* Title */}
        <h2 className="text-xl font-bold text-slate-900 mb-2">
          {title}
        </h2>

        {/* Message */}
        <p className="text-sm text-slate-700 mb-6">
          {message}
        </p>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg ${style.confirmBg} ${style.confirmText} px-4 py-2 text-sm font-semibold transition-colors`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
