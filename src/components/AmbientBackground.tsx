/**
 * AmbientBackground - Fondo ambiental con esferas difuminadas
 * Agrega profundidad visual al sistema mediante orbes animados con blur
 */

import React from 'react'

export default function AmbientBackground() {
  return (
    <div className="ambient-bg" aria-hidden="true">
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />
    </div>
  )
}
