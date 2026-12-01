// Reglas centralizadas y configurables de compatibilidad de servicios para transferencias.
// Filtra la lista de los 17 servicios de hospitalización mostrando solo aquellos
// donde el paciente puede ser admitido según su edad, sexo y servicio actual.

import type { Patient } from '@/types'

export interface ServicioDestino {
  IdServicio: number
  Nombre: string
}

// Límites configurables según protocolos institucionales del Hospital Rezola
export const CONFIG_ADMISION = {
  MAX_DIAS_NEONATO: 30,
  MAX_ANIOS_PEDIATRIA: 14,
  MIN_ANIOS_ADULTO: 15,
  MIN_ANIOS_OBSTETRICIA: 10,
} as const

// Grupos de servicios según IdServicio oficial de SQL Server (IdTipoServicio = 3)
const SERVICIOS_NEONATOLOGIA = new Set([290, 255, 249, 318, 317])
const SERVICIOS_PEDIATRIA = new Set([213])
const SERVICIOS_ADULTOS = new Set([216, 179, 2])
const SERVICIOS_OBSTETRICIA_GINECO = new Set([219, 399, 400, 401])
const SERVICIOS_SALUD_MENTAL = new Set([420])
// Transversales (Cirugía 218, SOP 6, URPA 405): disponibles para cualquier grupo etario

type EtapaVida = 'neonato' | 'pediatrico' | 'adulto' | 'desconocida'

/**
 * Determina la etapa de vida del paciente a partir de su edad y unidad (días, meses, años).
 */
export function detectarEtapaVida(edad?: number | null, unidad?: string | null): EtapaVida {
  const valor = Number(edad)
  if (!Number.isFinite(valor) || valor < 0) return 'desconocida'

  const u = (unidad || '').toLowerCase().trim()
  if (u.includes('hora') || u.includes('min')) {
    return 'neonato'
  }
  if (u.includes('dia') || u.includes('día')) {
    return valor <= CONFIG_ADMISION.MAX_DIAS_NEONATO ? 'neonato' : 'pediatrico'
  }
  if (u.includes('mes')) {
    return valor < 1 ? 'neonato' : 'pediatrico'
  }

  // Por defecto se interpreta en años
  if (valor === 0 && !u) return 'desconocida'
  if (valor <= CONFIG_ADMISION.MAX_ANIOS_PEDIATRIA) return 'pediatrico'
  return 'adulto'
}

/**
 * Indica si un servicio de destino es compatible con el perfil del paciente.
 */
export function esServicioCompatible(idServicio: number, patient: Patient | null): boolean {
  if (!patient) return true

  // No ofrecer el mismo servicio en el que ya está hospitalizado
  if (patient.servicioId != null && Number(patient.servicioId) === Number(idServicio)) {
    return false
  }

  const etapa = detectarEtapaVida(patient.edad, patient.edadDescripcion)
  const esFemenino = patient.genero === 'F'

  // Servicios de Ginecología y Obstetricia: solo pacientes de sexo femenino en edad compatible
  if (SERVICIOS_OBSTETRICIA_GINECO.has(idServicio)) {
    if (!esFemenino) return false
    if (etapa === 'neonato') return false
    if (etapa === 'pediatrico') {
      const u = (patient.edadDescripcion || '').toLowerCase()
      const esAnios = !u || u.includes('año') || u.includes('anio')
      if (!esAnios || Number(patient.edad) < CONFIG_ADMISION.MIN_ANIOS_OBSTETRICIA) {
        return false
      }
    }
    return true
  }

  if (etapa === 'desconocida') return true

  if (etapa === 'neonato') {
    if (SERVICIOS_ADULTOS.has(idServicio) || SERVICIOS_SALUD_MENTAL.has(idServicio)) return false
    return true
  }

  if (etapa === 'pediatrico') {
    if (SERVICIOS_NEONATOLOGIA.has(idServicio) || SERVICIOS_ADULTOS.has(idServicio)) return false
    return true
  }

  // Etapa adulto (>= 15 años)
  if (SERVICIOS_NEONATOLOGIA.has(idServicio) || SERVICIOS_PEDIATRIA.has(idServicio)) {
    return false
  }

  return true
}

/**
 * Filtra el listado completo de servicios devolviendo únicamente los compatibles para transferencia.
 */
export function filtrarServiciosCompatibles<T extends ServicioDestino>(
  servicios: T[],
  patient: Patient | null,
): T[] {
  return (servicios || []).filter((srv) => esServicioCompatible(Number(srv.IdServicio), patient))
}
