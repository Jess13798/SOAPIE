// Propósito: Composable reutilizable del módulo "pacientes".
// Responsable de mantener separadas las reglas de este archivo.

import { ref } from 'vue'
import type { Patient, PacienteBD } from '@/types'
import { pacientesService, type PacienteBusqueda, type Servicio } from '@/services/api'

/**


 * Implementa la operación "usePatients".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


export function usePatients() {
  const pacientes = ref<Patient[]>([])
  const selectedPatient = ref<Patient | null>(null)
  const servicios = ref<Servicio[]>([])
  const servicioSeleccionado = ref<string>('')
  const isLoadingPacientes = ref(false)
  const errorPacientes = ref<string | null>(null)

  /**


   * Implementa la operación "convertirPacienteBD".


   * Mantiene aislada la responsabilidad principal de este archivo.


   */


  function calcularFechaAsignacionTs(pacienteBD: PacienteBD): number | null {
    const rawAsignacion = pacienteBD.FechaAsignacion
    if (rawAsignacion) {
      const parsed = Date.parse(String(rawAsignacion))
      if (!Number.isNaN(parsed)) return parsed
    }

    const rawFecha = pacienteBD.FechaIngresoServicio
    if (!rawFecha) return null
    const d = new Date(rawFecha)
    if (Number.isNaN(d.getTime())) return null

    const rawHora = (pacienteBD.HoraIngresoServicio || '').toString().trim()
    const match = rawHora.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/)
    const hh = match ? Number(match[1]) : d.getUTCHours()
    const mm = match ? Number(match[2]) : d.getUTCMinutes()
    const ss = match && match[3] ? Number(match[3]) : d.getUTCSeconds()

    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh, mm, ss, 0)
  }

  function convertirPacienteBD(pacienteBD: PacienteBD): Patient {
    const pacienteId = pacienteBD.IdPaciente ? String(pacienteBD.IdPaciente) : (pacienteBD.IdCuentaAtencion || '')
    const edadNum = Number(pacienteBD.Edad)
    const edad = Number.isFinite(edadNum) ? edadNum : 0
    /**

     * Implementa la operación "edadDescripcion" mediante una función auxiliar exportable.

     */

    const edadDescripcion = (pacienteBD.TipoEdad || '').toString().trim()
    const nombreCompleto = (pacienteBD.Pacientes || '').trim()

    return {
      id: pacienteId,
      idEspecialidad: pacienteBD.IdEspecialidad ? String(pacienteBD.IdEspecialidad) : '',
      idProducto: pacienteBD.IdProducto ? String(pacienteBD.IdProducto) : '',
      servicioId: pacienteBD.IdServicio || null,
      nombreCompleto,
      nombre: nombreCompleto.split(/\s+/)[0] || '',
      apellido: nombreCompleto,
      edad,
      edadDescripcion,
      genero: (Number((pacienteBD as any).IdTipoSexo) === 2 ? 'F' : 'M') as 'M' | 'F',
      dni: pacienteBD.Dni || '',
      numCuenta: pacienteBD.IdCuentaAtencion || '',
      historiaClinica: pacienteBD.NroHistoriaClinica || '',
      servicio: pacienteBD.Nombre || '',
      medico: '',
      financiamiento: 'ESTRATEGIA',
      habitacion: pacienteBD.Codigo || '',
      cama: '',
      diagnostico: '',
      fechaIngreso: (() => {
        const rawFecha = (pacienteBD as any).FechaIngresoServicio
        const rawHora = ((pacienteBD as any).HoraIngresoServicio || '').toString().trim()
        if (!rawFecha) return ''
        const d = new Date(rawFecha)
        if (Number.isNaN(d.getTime())) return String(rawFecha)
        const dd = String(d.getUTCDate()).padStart(2, '0')
        const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
        const yyyy = d.getUTCFullYear()
        const hhmm = rawHora ? rawHora.slice(0, 5) : ''
        return hhmm ? `${dd}/${mm}/${yyyy} ${hhmm}` : `${dd}/${mm}/${yyyy}`
      })(),
      fechaAsignacionTs: calcularFechaAsignacionTs(pacienteBD),
      idEstancia: pacienteBD.IdEstanciaHospitalaria != null ? Number(pacienteBD.IdEstanciaHospitalaria) : null,
      estado: 'estable',
    }
  }

  /**


   * Implementa la operación "cargarPacientes".


   * Mantiene aislada la responsabilidad principal de este archivo.


   */


  async function cargarPacientes(servicioId: string = '') {
    // Sin servicio seleccionado: lista vacía (el usuario elige desde el buscador).
    // Con un servicio concreto se consulta al backend.
    if (!servicioId) {
      pacientes.value = []
      selectedPatient.value = null
      isLoadingPacientes.value = false
      return
    }

    try {
      isLoadingPacientes.value = true
      errorPacientes.value = null

      const data: PacienteBD[] = await pacientesService.getPacientes(servicioId)
      pacientes.value = data.map(convertirPacienteBD)

      if (pacientes.value.length > 0) {
        selectedPatient.value = pacientes.value[0]
      } else {
        selectedPatient.value = null
      }
    } catch (err: any) {
      console.error('Error cargando pacientes:', err)
      errorPacientes.value = err.message || 'Error al conectar con el servidor'
      pacientes.value = []
      selectedPatient.value = null
    } finally {
      isLoadingPacientes.value = false
    }
  }

  /**


   * Implementa la operación "cargarServicios".


   * Mantiene aislada la responsabilidad principal de este archivo.


   */


  async function cargarServicios() {
    try {
      const data = await pacientesService.getServicios()
      servicios.value = data || []
    } catch (err) {
      console.error('Error cargando servicios:', err)
    }
  }

  /**


   * Implementa la operación "cambiarServicio".


   * Mantiene aislada la responsabilidad principal de este archivo.


   */


  function cambiarServicio(servicioId: string) {
    servicioSeleccionado.value = servicioId
    cargarPacientes(servicioId)
  }

  // Selecciona un paciente encontrado con el buscador global:
  // cambia al servicio donde está y lo marca como paciente seleccionado.
  /**

   * Implementa la operación "seleccionarPacienteGlobal".

   * Mantiene aislada la responsabilidad principal de este archivo.

   */

  async function seleccionarPacienteGlobal(paciente: PacienteBusqueda) {
    const servicioId = paciente.IdServicio ? String(paciente.IdServicio) : ''
    if (!servicioId) return

    servicioSeleccionado.value = servicioId
    await cargarPacientes(servicioId)

    const encontrado = pacientes.value.find((p) =>
      (p.id && String(p.id) === String(paciente.IdPaciente)) ||
      (paciente.IdCuentaAtencion != null && p.numCuenta && String(p.numCuenta) === String(paciente.IdCuentaAtencion)) ||
      (paciente.Historia && p.historiaClinica && String(p.historiaClinica) === String(paciente.Historia)) ||
      (paciente.Dni && p.dni && String(p.dni) === String(paciente.Dni))
    )
    if (encontrado) selectedPatient.value = encontrado
  }

  return {
    pacientes,
    selectedPatient,
    servicios,
    servicioSeleccionado,
    isLoadingPacientes,
    errorPacientes,
    cargarPacientes,
    cargarServicios,
    cambiarServicio,
    seleccionarPacienteGlobal,
  }
}
