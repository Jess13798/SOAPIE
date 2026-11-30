<!-- Propósito: Componente visual del módulo "pacientes". -->

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <!-- Backdrop -->
      <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" @click="$emit('close')"></div>
      
      <!-- Modal Content -->
      <div class="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-sky-200/80 bg-white shadow-2xl">
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-sky-950/40 bg-gradient-to-r from-sky-900 to-sky-800 px-5 py-3">
          <div class="flex items-center gap-3">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/20">
              <Bed class="h-5 w-5" />
            </div>
            <div class="leading-tight">
              <h3 class="text-base font-bold text-white tracking-tight">Camas Disponibles</h3>
              <p v-if="servicioActual" class="text-xs font-medium text-sky-200/90">{{ servicioActual }}</p>
            </div>
          </div>
          <button
            type="button"
            @click="$emit('close')"
            class="rounded-lg p-1.5 text-sky-100 transition-colors hover:bg-white/15 hover:text-white"
            aria-label="Cerrar"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <!-- Body -->
        <div class="flex-1 overflow-y-auto bg-sky-50/80 p-5 space-y-4">
          <!-- Tarjeta de camas -->
          <div class="rounded-xl border border-sky-200/80 bg-white p-4 shadow-2xs">
            <div v-if="loading" class="flex items-center justify-center py-8">
              <div class="h-7 w-7 animate-spin rounded-full border-3 border-sky-200 border-t-sky-600"></div>
            </div>
            <div v-else-if="pacientes.length === 0" class="py-8 text-center text-sm font-medium text-slate-400">
              No hay camas disponibles en este servicio.
            </div>
            <div v-else class="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
              <button
                v-for="paciente in pacientes"
                :key="paciente.id"
                type="button"
                @click="selectPaciente(paciente)"
                :title="paciente.cama + (paciente.tipoCama ? ' · ' + paciente.tipoCama : '')"
                :class="[
                  'flex h-[64px] flex-col items-center justify-center gap-1 rounded-xl border px-2 transition-all text-center',
                  selectedPaciente?.id === paciente.id
                    ? 'border-green-600 bg-green-600 text-white shadow-sm ring-2 ring-green-500/25'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-green-500 hover:bg-green-50'
                ]"
              >
                <span class="w-full text-center text-[15px] font-extrabold leading-none">{{ paciente.cama }}</span>
                <span
                  v-if="paciente.tipoCama"
                  :class="[
                    'w-full truncate rounded-md px-1.5 py-0.5 text-center text-[10px] font-bold leading-tight',
                    selectedPaciente?.id === paciente.id ? 'bg-white/20 text-white' : colorTipoCama(paciente.tipoCama)
                  ]"
                >{{ paciente.tipoCama }}</span>
              </button>
            </div>
          </div>

          <!-- Selector de Médico -->
          <div v-if="mostrarMedico" class="relative rounded-xl border border-sky-200/80 bg-white p-4 shadow-2xs">
            <label class="mb-1.5 block text-xs font-bold uppercase tracking-wide text-sky-800">Médico</label>
            <input
              v-model="medicoSearch"
              type="text"
              placeholder="Buscar o seleccionar nombre del médico..."
              class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 shadow-2xs outline-none transition-all focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15"
              :readonly="!!medicoSeleccionadoNombre && !editandoMedico"
              @focus="openMedicosDropdown"
              @click="openMedicosDropdown"
              @input="onMedicoInput"
              @blur="scheduleCloseMedicos"
            />
            <div
              v-if="showMedicos"
              class="fixed left-1/2 z-[1000] mt-1 max-h-64 w-[90vw] max-w-2xl -translate-x-1/2 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-2xl ring-1 ring-black/5"
            >
              <div v-if="loadingMedicos" class="px-3 py-2 text-xs text-slate-500">Cargando...</div>
              <div v-else-if="medicosError" class="px-3 py-2 text-xs text-red-500">{{ medicosError }}</div>
              <template v-else>
                <button
                  v-for="med in filteredMedicos"
                  :key="med.IdMedico"
                  type="button"
                  class="block w-full rounded-lg px-3 py-2 text-left transition-colors hover:bg-sky-50"
                  @mousedown.prevent="selectMedico(med)"
                >
                  <span class="block text-[13px] font-semibold text-slate-800">{{ med.Medico }}</span>
                </button>
                <div v-if="filteredMedicos.length === 0" class="px-3 py-2 text-xs text-slate-400">Sin resultados</div>
              </template>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="flex items-center justify-end gap-2.5 border-t border-sky-100 bg-white px-5 py-3">
          <button
            type="button"
            @click="$emit('close')"
            class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            @click="guardarSeleccion"
            :disabled="!selectedPaciente || isSubmitting || (mostrarMedico && !medicoSeleccionadoNombre && !medicoSearch)"
            class="rounded-xl bg-green-600 px-5 py-2 text-xs font-bold text-white shadow-sm transition-all hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {{ isSubmitting ? 'Guardando...' : 'Guardar' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { Bed, X } from 'lucide-vue-next'
import type { Patient } from '@/types'
import { catalogosService, pacientesService } from '@/services/api'

const props = defineProps<{
  isOpen: boolean
  servicioSeleccionado?: string
  idEspecialidad?: string | number | null
  mostrarMedico?: boolean
  isSubmitting?: boolean
}>()

const emit = defineEmits<{
  close: []
  'select-paciente': [paciente: Patient]
}>()

const loading = ref(false)
const pacientes = ref<Patient[]>([])
const selectedPaciente = ref<Patient | null>(null)
const medicos = ref<{ IdMedico: number; IdEmpleado: number; IdEspecialidad: number; Especialidad?: string; Medico: string }[]>([])
const medicoSearch = ref('')
const medicoSeleccionadoNombre = ref('')
const medicoSeleccionadoId = ref<number | null>(null)
const showMedicos = ref(false)
const mostrarTodosMedicos = ref(true)
const medicosError = ref('')
const loadingMedicos = ref(false)
const hideMedicoTimeout = ref<number | null>(null)
const editandoMedico = ref(false)

async function fetchMedicos() {
  const especialidadId = props.idEspecialidad
  if (!especialidadId) {
    medicos.value = []
    medicosError.value = 'El servicio no tiene especialidad asociada'
    return
  }
  try {
    loadingMedicos.value = true
    medicosError.value = ''
    const data = await catalogosService.getMedicosPorEspecialidad(String(especialidadId))
    medicos.value = Array.isArray(data) ? data : []
  } catch (err: any) {
    console.error('Error cargando medicos', err)
    medicosError.value = err?.message || 'No se pudieron cargar los médicos'
    medicos.value = []
  } finally {
    loadingMedicos.value = false
  }
}

// Obtener el nombre del servicio del primer paciente
const servicioActual = computed(() => {
  if (pacientes.value.length > 0 && pacientes.value[0].servicio) {
    return pacientes.value[0].servicio
  }
  return 'Sin servicio seleccionado'
})

const filteredMedicos = computed(() => {
  if (mostrarTodosMedicos.value) return medicos.value
  const q = medicoSearch.value.trim().toLowerCase()
  if (!q) return medicos.value
  return medicos.value.filter(m => m.Medico.toLowerCase().includes(q))
})

// Cada tipo de cama tiene su propio color para identificarlo a simple vista.
// Se compara por el nombre del tipo (es lo que devuelve la BD, vía TiposCama.Descripcion).
// El orden importa: los nombres compuestos se evalúan antes que los simples.
function colorTipoCama(tipoCama: string): string {
  const t = (tipoCama || '').toLowerCase()
  if (t.includes('cuna aislado')) return 'bg-red-400 text-white'
  if (t.includes('aislado')) return 'bg-red-600 text-white'
  if (t.includes('cuidados intensivos')) return 'bg-orange-600 text-white'
  if (t.includes('cardiac') || t.includes('cardíac')) return 'bg-pink-600 text-white'
  if (t.includes('psiquiatric') || t.includes('psiquiátric')) return 'bg-violet-600 text-white'
  if (t.includes('seguridad')) return 'bg-blue-600 text-white'
  if (t.includes('incubadora')) return 'bg-cyan-600 text-white'
  if (t.includes('cama cuna')) return 'bg-indigo-600 text-white'
  if (t.includes('cuna')) return 'bg-teal-600 text-white'
  if (t.includes('camilla')) return 'bg-amber-400 text-slate-900'
  if (t.includes('cama')) return 'bg-slate-500 text-white'
  return 'bg-slate-400 text-white'
}

async function fetchPacientes() {
  loading.value = true
  try {
    const data = await pacientesService.getPacientes(props.servicioSeleccionado)
    console.log('Pacientes recibidos:', data.length)
    
    // Convertir los datos al formato Patient - solo camas sin paciente
    pacientes.value = data
      .filter((p: any) => (!p.Pacientes || p.Pacientes.trim() === '') && !!p.IdCama)
      .map((p: any) => ({
        id: p.IdCama ? String(p.IdCama) : '',
        nombre: '',
        apellido: p.Codigo || '', // Mostrar el codigo de la cama
        edad: 0,
        genero: 'M' as const,
        dni: '',
        numCuenta: '',
        historiaClinica: '',
        servicio: p.Nombre || '',
        medico: '',
        financiamiento: 'ESTRATEGIA',
        habitacion: p.Codigo || '',
        cama: p.Codigo || '',
        tipoCama: p.TipoCama || '',
        diagnostico: '',
        fechaIngreso: new Date().toISOString().split('T')[0],
        estado: 'estable' as const,
      }))
  } catch (error) {
    console.error('Error fetching patients:', error)
    pacientes.value = []
  } finally {
    loading.value = false
  }
}

function selectPaciente(paciente: Patient) {
  selectedPaciente.value = paciente
}

function openMedicosDropdown() {
  clearMedicoHide()
  showMedicos.value = true
  mostrarTodosMedicos.value = true
  editandoMedico.value = true
  if (medicoSeleccionadoNombre.value) {
    medicoSearch.value = ''
  }
  if (!medicos.value.length) {
    fetchMedicos()
  }
}

function onMedicoInput() {
  showMedicos.value = true
  mostrarTodosMedicos.value = false
  editandoMedico.value = true
}

function selectMedico(med: { IdMedico: number; Medico: string }) {
  medicoSeleccionadoId.value = med.IdMedico
  medicoSeleccionadoNombre.value = med.Medico
  medicoSearch.value = med.Medico
  showMedicos.value = false
  mostrarTodosMedicos.value = false
  editandoMedico.value = false
}

function scheduleCloseMedicos() {
  clearMedicoHide()
  hideMedicoTimeout.value = window.setTimeout(() => {
    showMedicos.value = false
    editandoMedico.value = false
    if (medicoSeleccionadoNombre.value) {
      medicoSearch.value = medicoSeleccionadoNombre.value
    } else {
      medicoSearch.value = ''
    }
  }, 120)
}

function clearMedicoHide() {
  if (hideMedicoTimeout.value !== null) {
    clearTimeout(hideMedicoTimeout.value)
    hideMedicoTimeout.value = null
  }
}

function guardarSeleccion() {
  if (!selectedPaciente.value || props.isSubmitting) return
  const nombreMedico = (medicoSeleccionadoNombre.value || medicoSearch.value).trim()
  emit('select-paciente', { ...selectedPaciente.value, medico: nombreMedico, idMedicoOrdena: medicoSeleccionadoId.value || null })
}

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    selectedPaciente.value = null
    medicoSeleccionadoNombre.value = ''
    medicoSeleccionadoId.value = null
    medicoSearch.value = ''
    medicos.value = []
    fetchPacientes()
  }
})
</script>
