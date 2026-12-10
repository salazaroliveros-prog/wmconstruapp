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
      confirmClass: 'btn-glass-danger',
      bg: 'glass-strong',
      border: 'border-glass-danger',
    },
    warning: {
      icon: '⚡',
      confirmClass: 'btn-glass',
      bg: 'glass-strong',
      border: 'border-glass-warning',
    },
    info: {
      icon: 'ℹ️',
      confirmClass: 'btn-glass',
      bg: 'glass-strong',
      border: 'border-glass',
    },
  }

  const style = typeStyles[type]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 glass-bg"
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)', backdropFilter: 'blur(4px)' }}
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div className={`relative w-full max-w-md rounded-xl border ${style.border} ${style.bg} p-6 shadow-xl`}>
        {/* Icon */}
        <div className="mb-4">
          <span className="text-4xl" aria-hidden="true">
            {style.icon}
          </span>
        </div>

        {/* Title */}
        <h2 className="text-xl font-bold mb-2">
          {title}
        </h2>

        {/* Message */}
        <p className="text-sm text-muted mb-6">
          {message}
        </p>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="btn-glass"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`btn-glass ${style.confirmClass}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
