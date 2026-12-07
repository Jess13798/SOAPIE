/**
 * Capa de Servicios de API para el Frontend
 * Centraliza todas las llamadas HTTP al backend para evitar URLs quemadas y código duplicado.
 */

import type { Patient, NotaEnfermeria, PacienteBD, ServicioPlanificado, SignoVitalHistorial } from '@/types'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'


// 0. SESIÓN / TOKEN
const TOKEN_KEY = 'token'

export class ApiError extends Error {
    constructor(message: string, readonly status: number) {
        super(message)
        this.name = 'ApiError'
    }
}

/**
 * Implementa la operación "getToken".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


export function getToken(): string | null {
    return sessionStorage.getItem(TOKEN_KEY)
}

/**
 * Implementa la operación "setToken".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


export function setToken(token: string): void {
    sessionStorage.setItem(TOKEN_KEY, token)
}

/**
 * Implementa la operación "limpiarSesion".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


export function limpiarSesion(): void {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem('usuarioLogueado')
    sessionStorage.removeItem('empleadoLogueado')
    sessionStorage.removeItem('idEmpleado')
    sessionStorage.removeItem('turno')
}

// Helper interno para peticiones JSON
async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${BASE_URL}${endpoint}`
    const token = getToken()

    const config: RequestInit = {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers,
        },
    }

    const response = await fetch(url, config)

    // Token inválido o expirado: se limpia la sesión y se vuelve al login
    if (response.status === 401) {
        limpiarSesion()
        if (typeof window !== 'undefined' && window.location.pathname !== '/') {
            window.location.href = '/'
        }
    }

    if (!response.ok) {
        let errorDetalle = `Error HTTP ${response.status}: ${response.statusText}`
        try {
            const errorJson = await response.json()
            if (errorJson?.mensaje) errorDetalle = errorJson.mensaje
        } catch {
            // Ignorar si la respuesta de error no es JSON
        }
        throw new ApiError(errorDetalle, response.status)
    }

    return response.json()
}

export interface RegistroKardex {
    IdKardex: number
    IdDetalle?: number
    IdNota?: number | null
    IdCuenta: number
    IdServicio: number | null
    Fecha: string
    Turno: 'M' | 'T' | 'N'
    Categoria: 'CUIDADO' | 'MEDICAMENTO'
    Detalle: string | null
    Medicamento: string | null
    Dosis: string | null
    Via: string | null
    Frecuencia: string | null
    HoraProgramada: string | null
    Estado: 'PENDIENTE' | 'ADMINISTRADO' | 'NO_ADMINISTRADO' | null
    Observacion: string | null
    IdEmpleado: number | null
    Responsable: string | null
    FechaHora: string
}

// 1. AUTENTICACIÓN / LOGIN
export interface LoginPayload {
    usuario: string
    Password: string
}

export interface LoginResponse {
    success: boolean
    mensaje: string
    token?: string
    usuario?: string
    empleado?: string
    idEmpleado?: string | number
    turno?: 'dia' | 'noche'
}

export const authService = {
    login(payload: LoginPayload): Promise<LoginResponse> {
        return request<LoginResponse>('/login', {
            method: 'POST',
            body: JSON.stringify(payload),
        })
    },
}

// 2. PACIENTES Y SERVICIOS
export interface Servicio {
    IdServicio: number
    Nombre: string
}

export interface PacienteSinCama {
    IdCuentaAtencion: string | number | null
    IdPaciente?: string | number | null
    PACIENTE?: string | null
    FECHA_ENVIO?: string | null
    HORA_ENVIO?: string | null
    INTERVALO_TIEMPO?: string | null
    SERVICIOFINAL?: string | null
    IdEspecialidad?: string | number | null
}

export interface PacienteBusqueda {
    IdPaciente: number
    Paciente: string
    Dni: string | null
    Historia: string | number | null
    IdServicio: number | null
    Servicio: string | null
    Cama: string | null
    IdCuentaAtencion: number | null
}

export const pacientesService = {
    getPacientes(servicioId?: string): Promise<PacienteBD[]> {
        const query = servicioId ? `?servicioId=${encodeURIComponent(servicioId)}` : ''
        return request<PacienteBD[]>(`/pacientes${query}`)
    },

    getServicios(): Promise<Servicio[]> {
        return request<Servicio[]>('/servicios')
    },

    buscarPacientes(query: string): Promise<PacienteBusqueda[]> {
        return request<PacienteBusqueda[]>(`/pacientes/buscar?q=${encodeURIComponent(query)}`)
    },

    getPacientesSinCama(nombreServicio?: string): Promise<PacienteSinCama[]> {
        const query = nombreServicio ? `?servicio=${encodeURIComponent(nombreServicio)}` : ''
        return request<PacienteSinCama[]>(`/pacientes-sin-cama${query}`)
    },
}

// 3. GESTIÓN DE CAMAS Y TRASLADOS
export interface AsignarCamaPayload {
    IdPaciente: number
    IdCuentaAtencion: number
    IdCama: number
    IdMedicoOrdena?: number | null
}

export interface MoverCamaPayload {
    IdPaciente: number
    IdCama: number
    IdCuentaAtencion: number
}

export interface TransferenciaEstanciaPayload {
    idAtencion: string | number
    idMedicoOrdena?: number | null
    idServicio: string | number
    idDiagnostico?: number | null
    fechaOcupacion: string
    horaOcupacion: string
    idProducto?: string | number
    idEmpleado?: string | number | null
    fechaModificacion?: string
    idPaciente?: string | number
}

export const camasService = {
    asignarCama(payload: AsignarCamaPayload): Promise<{ success: boolean; mensaje?: string }> {
        return request<{ success: boolean; mensaje?: string }>('/asignar-cama', {
            method: 'POST',
            body: JSON.stringify(payload),
        })
    },

    moverCama(payload: MoverCamaPayload): Promise<{ success: boolean; mensaje?: string }> {
        return request<{ success: boolean; mensaje?: string }>('/mover-cama', {
            method: 'POST',
            body: JSON.stringify(payload),
        })
    },

    registrarTransferencia(payload: TransferenciaEstanciaPayload): Promise<{ success: boolean; mensaje?: string }> {
        return request<{ success: boolean; mensaje?: string }>('/transferencia-estancia', {
            method: 'POST',
            body: JSON.stringify(payload),
        })
    },
}

// 4. NOTAS DE ENFERMERÍA Y SIGNOS VITALES
export const notasService = {
    getNotas(): Promise<NotaEnfermeria[]> {
        return request<NotaEnfermeria[]>('/notas')
    },

    guardarNota(nota: Partial<NotaEnfermeria>): Promise<{
        success: boolean
        id: string | number
        idNotaEnfermeria?: number | null
        turno?: 'dia' | 'noche'
        vitalesRegistrados?: boolean
        servicioId?: number | null
        serviciosPlanificados?: ServicioPlanificado[]
        fecha: string
        hora: string
        fechaFirmada: string
        horaFirmada: string
        isFirmada: boolean
    }> {
        return request<{
            success: boolean
            id: string | number
            idNotaEnfermeria?: number | null
            turno?: 'dia' | 'noche'
            vitalesRegistrados?: boolean
            servicioId?: number | null
            serviciosPlanificados?: ServicioPlanificado[]
            fecha: string
            hora: string
            fechaFirmada: string
            horaFirmada: string
            isFirmada: boolean
        }>('/notas', {
            method: 'POST',
            body: JSON.stringify(nota),
        })
    },

    eliminarNota(id: string | number): Promise<{ success: boolean }> {
        return request<{ success: boolean }>(`/notas/${id}`, {
            method: 'DELETE',
        })
    },

    getHistorialVitals(idNota: string | number, limit = 10, page = 1): Promise<SignoVitalHistorial[]> {
        return request<SignoVitalHistorial[]>(`/notas/${idNota}/vitals?limit=${limit}&page=${page}`)
    },

    getHistorialVitalsPorAtencion(idCuenta: string | number, limit = 10, page = 1): Promise<SignoVitalHistorial[]> {
        return request<SignoVitalHistorial[]>(`/atenciones/${idCuenta}/vitals?limit=${limit}&page=${page}`)
    },

    getBalanceHidrico(idCuenta: string | number, fecha?: string): Promise<any[]> {
        const qs = fecha ? `?idCuenta=${idCuenta}&fecha=${fecha}` : `?idCuenta=${idCuenta}`
        return request<any[]>(`/balance-hidrico${qs}`)
    },

    guardarBalanceHidrico(registro: any): Promise<{ success: boolean; id: number }> {
        return request<{ success: boolean; id: number }>('/balance-hidrico', {
            method: 'POST',
            body: JSON.stringify(registro),
        })
    },

    eliminarBalanceHidrico(id: string | number): Promise<{ success: boolean }> {
        return request<{ success: boolean }>(`/balance-hidrico/${id}`, {
            method: 'DELETE',
        })
    },
}

export const kardexService = {
    getRegistros(idCuenta: string | number, fecha: string): Promise<RegistroKardex[]> {
        const params = new URLSearchParams({ idCuenta: String(idCuenta), fecha })
        return request<RegistroKardex[]>(`/kardex?${params.toString()}`)
    },

    guardarRegistro(registro: {
        idNota?: string | number | null
        idPaciente: string | number
        idCuenta: string | number
        idServicio?: string | number | null
        idEmpleado?: string | number | null
        fecha: string
        turno: 'M' | 'T' | 'N'
        categoria: 'cuidado' | 'medicamento'
        detalle?: string
        medicamento?: string
        dosis?: string
        via?: string
        frecuencia?: string
        horaProgramada?: string
        estado?: 'pendiente' | 'administrado' | 'no_administrado'
        observacion?: string
    }): Promise<{ success: boolean; id: number }> {
        return request<{ success: boolean; id: number }>('/kardex', {
            method: 'POST',
            body: JSON.stringify(registro),
        })
    },
}

// 5. DIAGNÓSTICOS Y MÉDICOS
export interface Medico {
    IdMedico: number
    IdEmpleado: number
    IdEspecialidad: number
    Especialidad?: string
    Medico: string
}

export interface Diagnostico {
    CodigoCIE10: string
    IdDiagnostico: number
    IdAtencionDiagnostico: number
    Descripcion: string
    Codigo: string
}

export interface CatalogoNoc {
    id: number
    codigo: string
    resultado: string
    definicion: string | null
    escalaLikert: string | null
}

export interface CatalogoNic {
    id: number
    codigo: string
    intervencion: string
    definicion: string | null
}

export interface NandaConInterrelaciones {
    id: number
    codigo: string
    dominio: string | null
    clase: string | null
    diagnostico: string
    definicion: string | null
    noc: CatalogoNoc[]
    nic: CatalogoNic[]
}

export interface ServicioCatalogo {
    id: number
    codigo: string
    nombre: string
}

const medicosPorEspecialidadCache = new Map<string, Promise<Medico[]>>()

export const catalogosService = {
    getMedicosPorEspecialidad(especialidadId: string | number): Promise<Medico[]> {
        const key = String(especialidadId)
        const cached = medicosPorEspecialidadCache.get(key)
        if (cached) return cached
        const req = request<Medico[]>(`/medicos?especialidadId=${encodeURIComponent(especialidadId)}`)
            .catch((err) => {
                medicosPorEspecialidadCache.delete(key)
                throw err
            })
        medicosPorEspecialidadCache.set(key, req)
        return req
    },

    getDiagnosticosPorCuenta(idCuentaAtencion: string | number): Promise<Diagnostico[]> {
        return request<Diagnostico[]>(`/diagnosticos?idCuentaAtencion=${encodeURIComponent(idCuentaAtencion)}`)
    },

    getIdDiagnosticoPorCodigo(codigo: string): Promise<{ success: boolean; codigo: string; idDiagnostico: number }> {
        return request<{ success: boolean; codigo: string; idDiagnostico: number }>(`/diagnosticos?codigo=${encodeURIComponent(codigo)}`)
    },

    buscarNandaNocNic(buscar = ''): Promise<NandaConInterrelaciones[]> {
        const query = buscar ? `?buscar=${encodeURIComponent(buscar)}` : ''
        return request<NandaConInterrelaciones[]>(`/catalogos/nanda-noc-nic${query}`)
    },

    buscarServicios(buscar: string, opciones?: { idServicio?: number | string; idTipoFinanciamiento?: number | string; idCuentaAtencion?: number | string }): Promise<ServicioCatalogo[]> {
        const params = new URLSearchParams({ buscar })
        if (opciones?.idServicio) params.append('idServicio', String(opciones.idServicio))
        if (opciones?.idTipoFinanciamiento) params.append('idTipoFinanciamiento', String(opciones.idTipoFinanciamiento))
        if (opciones?.idCuentaAtencion) params.append('idCuentaAtencion', String(opciones.idCuentaAtencion))
        return request<ServicioCatalogo[]>(`/catalogos/servicios?${params.toString()}`)
    },

    obtenerServicioPorFinanciamiento(idProducto: number, idTipoFinanciamiento = 2): Promise<any> {
        return request<any>(`/catalogos/servicios/${idProducto}/financiamiento?idTipoFinanciamiento=${idTipoFinanciamiento}`)
    },

    getFechaServidor(): Promise<{ success: boolean; fechaHoraSQL: string; fecha: string; hora: string }> {
        return request<{ success: boolean; fechaHoraSQL: string; fecha: string; hora: string }>('/fecha-servidor')
    },

    getTipoFinanciamiento(idTipoFinanciamiento = 2): Promise<{ success: boolean; datos: any }> {
        return request<{ success: boolean; datos: any }>(`/tipos-financiamiento/${idTipoFinanciamiento}`)
    },
}

// ==========================================
// FACTURACIÓN / DESPACHO DE SERVICIOS (SIGH)
// ==========================================
export interface ServicioDespachoPayload {
    idOrden: number
    idProducto: number
    cantidad?: number
    precio: number
    total?: number
    labConfHIS?: string
    grupoHIS?: number
    subGrupoHIS?: number
    idUsuarioAuditoria: number
    idReceta?: number | null
    idDiagnostico?: number | null
}

export const facturacionService = {
    /**
     * Registra un CPT/insumo despachado en una orden de servicio.
     * Backend: dbo.FacturacionServicioDespachoAgregar (o su variante _Rc).
     */
    agregarServicioDespacho(
        datos: ServicioDespachoPayload,
        variante?: 'rc',
    ): Promise<{ success: boolean; variante: string; resultado: unknown }> {
        return request<{ success: boolean; variante: string; resultado: unknown }>(
            '/facturacion/servicio-despacho',
            { method: 'POST', body: JSON.stringify({ ...datos, variante }) },
        )
    },

    /**
     * Consulta los consumos y pagos por punto de carga de una cuenta de atención.
     * SP: dbo.FacturacionCuentasAtencionPtosXIdCuenta
     */
    getCuentasAtencionPtos(idCuenta: number): Promise<{ success: boolean; idCuenta: number; datos: any[] }> {
        return request<{ success: boolean; idCuenta: number; datos: any[] }>(`/facturacion/cuentas/${idCuenta}/puntos-carga`)
    },

    /**
     * Actualiza o inserta el acumulado de consumos/pagos por punto de carga.
     * SP: dbo.FacturacionCuentasAtencionPtosActualizar
     */
    actualizarCuentasAtencionPtos(payload: {
        esNueva?: boolean
        idCuentaAtencion: number
        idPuntoCarga: number
        totalConsumos?: number
        totalPagos?: number
        totalPagosReembolso?: number
    }): Promise<{ success: boolean; resultado: unknown }> {
        return request<{ success: boolean; resultado: unknown }>(
            '/facturacion/cuentas/puntos-carga',
            { method: 'POST', body: JSON.stringify(payload) },
        )
    },

    /**
     * Actualiza los importes globales de la cuenta de atención.
     * SP: dbo.FacturacionCuentasAtencionActualizaImportes
     */
    actualizarImportesCuenta(payload: {
        idCuentaAtencion: number
        totalExonerado?: number
        totalAsegurado?: number
        totalPagado?: number
        totalPorPagar?: number
    }): Promise<{ success: boolean; resultado: unknown }> {
        return request<{ success: boolean; resultado: unknown }>(
            '/facturacion/cuentas/actualiza-importes',
            { method: 'POST', body: JSON.stringify(payload) },
        )
    },

    /**
     * Consulta comprobantes de pago de la cuenta de atención.
     * SP: dbo.FacturacionCajaComprobantesPagoConsultarXIdCuentaAtencion
     */
    getComprobantesPago(idCuenta: number): Promise<{ success: boolean; idCuenta: number; datos: any[] }> {
        return request<{ success: boolean; idCuenta: number; datos: any[] }>(`/facturacion/cuentas/${idCuenta}/comprobantes-pago`)
    },

    /**
     * Obtiene los datos de una orden de servicio oficial de GalenHos.
     * SP: dbo.FactOrdenServicioSeleccionarPorId
     */
    getOrdenServicio(idOrden: number): Promise<{ success: boolean; orden: any }> {
        return request<{ success: boolean; orden: any }>(`/facturacion/ordenes/${idOrden}`)
    },

    /**
     * Anula una orden de servicio de CPT en GalenHos (cambio a IdEstadoFacturacion = 9,
     * financiamientos a 9, auditoría 'E' y descuento de saldos).
     */
    anularOrdenServicio(idOrden: number, payload: { idEmpleado?: number; observaciones?: string } = {}): Promise<{
        success: boolean
        idOrden: number
        idEstadoFacturacion: number
        montoDescontado: number
    }> {
        return request<{
            success: boolean
            idOrden: number
            idEstadoFacturacion: number
            montoDescontado: number
        }>(`/facturacion/ordenes/${idOrden}/anular`, {
            method: 'POST',
            body: JSON.stringify(payload),
        })
    },
}
