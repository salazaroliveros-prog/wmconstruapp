import React from 'react'

interface LogoProps {
  className?: string
  alt?: string
  style?: React.CSSProperties
}

/**
 * Logotipo de la aplicación (barra de construcción de la empresa).
 * La ruta se resuelve con BASE_URL para funcionar bajo /wmconstruapp/.
 */
export const LOGO_URL = `${import.meta.env.BASE_URL}logo.png`

export default function Logo({ className, alt = 'wmconstruapp', style }: LogoProps) {
  return <img className={className} src={LOGO_URL} alt={alt} draggable={false} style={style} />
}