import { useMemo } from 'react'
import { useAllModuleRecords } from '../routes/useAllModuleRecords'
import { buildIntelligence } from '../ai'
import IntelligencePanel from './IntelligencePanel'

/** Contenedor que alimenta el panel de inteligencia con los datos del usuario. */
export default function AiWorkspace({ userId }: { userId: string }) {
  const byModule = useAllModuleRecords(userId)
  const intelligence = useMemo(() => buildIntelligence(byModule), [byModule])
  return <IntelligencePanel intelligence={intelligence} />
}