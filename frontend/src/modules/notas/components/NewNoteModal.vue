<!-- Propósito: Componente visual del módulo "notas". -->

<template>
  <div v-if="isOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4">
    <!-- Backdrop -->
    <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"></div>
    
    <!-- Modal Content -->
    <div class="relative flex h-dvh sm:h-[88vh] w-full max-w-7xl transform flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl border-0 sm:border border-slate-200">
      <!-- Unified Header -->
      <div class="flex flex-col border-b border-slate-100 bg-white shrink-0">
        <!-- Top Bar: Title & Close -->
        <div class="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2.5 border-b border-slate-50">
          <div class="flex items-center gap-2.5 min-w-0">
            <div 
              :class="[
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-sm',
                nota ? (nota.isFirmada ? 'bg-emerald-500' : 'bg-blue-600') : 'bg-blue-600'
              ]"
            >
              <ClipboardList v-if="nota && nota.isFirmada" class="h-4 w-4 text-white" />
              <Pencil v-else-if="nota" class="h-4 w-4 text-white" />
              <PlusCircle v-else class="h-4 w-4 text-white" />
            </div>
            <h3 class="text-xs sm:text-[14.5px] font-black text-slate-800 uppercase tracking-tight leading-none mt-[2px] truncate">
              {{ nota ? (nota.isFirmada ? 'DETALLE DE NOTA' : 'MODIFICAR NOTA') : 'NUEVA NOTA DE ENFERMERIA' }} 
              NRO {{ noteNumber }}
            </h3>
          </div>
          
          <div class="flex flex-wrap items-center gap-2 sm:gap-3">
            <div
              v-if="nota?.isFirmada"
              class="flex flex-col gap-0.5 text-slate-600 bg-slate-100/70 px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm"
            >
              <div class="grid grid-cols-[40px_1fr] items-center gap-1.5">
                <span class="text-[9px] font-black uppercase text-sky-600">Inicio</span>
                <span class="text-[10px] font-bold tabular-nums">
                  {{ nota.fecha }}<span class="mx-1 opacity-0">|</span>{{ nota.hora }}
                </span>
              </div>
              <div class="grid grid-cols-[40px_1fr] items-center gap-1.5">
                <span class="text-[9px] font-black uppercase text-emerald-600">Fin</span>
                <span class="text-[10px] font-bold tabular-nums">
                  {{ nota.fechaFirmada || nota.fecha }}<span class="mx-1 opacity-0">|</span>{{ nota.horaFirmada || nota.hora }}
                </span>
              </div>
            </div>
            <button
              v-if="nota?.isFirmada"
              type="button"
              @click="handlePrint"
              class="flex h-8 items-center gap-1.5 rounded-md bg-sky-700 px-2.5 text-[10px] font-bold text-white shadow-sm transition-colors hover:bg-sky-800"
              title="Imprimir nota SOAPIE firmada"
            >
              <Printer class="h-3.5 w-3.5" />
              Imprimir
            </button>

            <!-- Live Clock -->
            <div v-else class="hidden md:flex items-center gap-2 text-slate-500 bg-slate-100/70 px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
              <Clock class="h-3.5 w-3.5" />
              <span class="text-[10.5px] font-black uppercase tracking-tight">{{ fechaHoraActual }}</span>
            </div>

            <button
              ref="nursingHistoryButton"
              type="button"
              aria-label="Ver historial de notas de enfermería"
              aria-haspopup="dialog"
              :aria-expanded="showNursingHistory"
              @click="openNursingHistory"
              class="flex h-8 w-8 items-center justify-center rounded-md border border-violet-700 bg-violet-600 text-white shadow-sm transition-colors hover:bg-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              title="Historial de notas de enfermería"
            >
              <History class="h-4 w-4" />
            </button>

            <button
              v-if="nota && !isNaN(Number(nota.id))"
              @click="showVitalsHistory = true"
              type="button"
              class="flex items-center justify-center w-8 h-8 rounded-md bg-slate-500 text-white hover:bg-slate-600 transition-colors shadow-sm active:scale-95 border border-slate-600"
              title="Historial de Signos Vitales"
            >
              <Book class="h-4 w-4" />
            </button>
            <button
              v-else
              type="button"
              disabled
              class="flex items-center justify-center w-8 h-8 rounded-md bg-slate-300 text-slate-400 cursor-not-allowed border border-slate-300"
              title="Historial disponible al guardar la nota"
            >
              <Book class="h-4 w-4" />
            </button>

            <!-- Vitales básicos: disponible siempre, incluso en nota nueva -->
            <button
              type="button"
              @click="showBasicVitals = true"
              class="flex items-center justify-center w-8 h-8 rounded-md bg-teal-600 text-white hover:bg-teal-700 transition-colors shadow-sm active:scale-95 border border-teal-700"
              title="Vitales básicos (Sat. oxígeno, Presión arterial, Temp, Pulso)"
            >
              <Activity class="h-4 w-4" />
            </button>

            <!-- Balance hídrico: disponible al guardar la nota (para registrar IdNota) -->
            <button
              v-if="nota && !isNaN(Number(nota.id))"
              type="button"
              @click="showBalanceHidrico = true"
              class="flex items-center justify-center w-8 h-8 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-sm active:scale-95 border border-indigo-700"
              title="Balance Hídrico"
            >
              <Droplet class="h-4 w-4" />
            </button>
            <button
              v-else
              type="button"
              disabled
              class="flex items-center justify-center w-8 h-8 rounded-md bg-slate-300 text-slate-400 cursor-not-allowed border border-slate-300"
              title="Balance disponible al guardar la nota"
            >
              <Droplet class="h-4 w-4" />
            </button>

            <button
              type="button"
              @click="showKardex = true"
              class="flex items-center justify-center w-8 h-8 rounded-md bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-sm active:scale-95 border border-emerald-800"
              title="Kardex de enfermería"
            >
              <ClipboardList class="h-4 w-4" />
            </button>

            <button 
              @click="$emit('close')"
              class="rounded-md p-1 bg-red-500 text-white hover:bg-red-600 transition-colors shadow-sm"
            >
              <X class="h-4 w-4 stroke-[3px]" />
            </button>
          </div>
        </div>

        <p v-if="printError" role="alert" class="px-6 pb-2 text-right text-xs font-semibold text-red-700">
          {{ printError }}
        </p>

        <!-- Datos del paciente: siempre visibles -->
        <div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-t border-sky-100 bg-gradient-to-r from-sky-50 via-white to-sky-50/60 px-3 sm:px-6 py-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-sky-600 text-xs font-bold text-white shadow-xs">
              {{ (patient.nombreCompleto || `${patient.nombre} ${patient.apellido}`).trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase() || 'PA' }}
            </div>
            <div class="min-w-0 leading-tight">
              <span class="block text-[10px] font-bold uppercase tracking-wider text-sky-700/80">Paciente</span>
              <span class="block truncate text-sm font-bold text-slate-800">
                {{ patient.nombreCompleto || `${patient.nombre} ${patient.apellido}`.trim() }}
              </span>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex items-center gap-1.5 rounded-lg border border-sky-200/80 bg-white px-2.5 py-1 text-xs shadow-2xs">
              <span class="font-semibold text-sky-700">Cuenta</span>
              <span class="font-bold text-slate-800 tabular-nums">{{ patient.numCuenta }}</span>
            </div>
            <div class="inline-flex items-center gap-1.5 rounded-lg border border-sky-200/80 bg-white px-2.5 py-1 text-xs shadow-2xs">
              <span class="font-semibold text-sky-700">H.C.</span>
              <span class="font-bold text-slate-800 tabular-nums">{{ patient.historiaClinica }}</span>
            </div>
            <div class="inline-flex items-center gap-1.5 rounded-lg border border-sky-200/80 bg-white px-2.5 py-1 text-xs shadow-2xs">
              <span class="font-semibold text-sky-700">Edad</span>
              <span class="font-bold text-slate-800">{{ edadPacienteTexto }}</span>
            </div>
            <div
              v-if="nota && (!puedeEditarNota || nota.isFirmada) && enfermeraMostrada"
              class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200/80 bg-indigo-50/80 px-2.5 py-1 text-xs shadow-2xs"
            >
              <span class="font-semibold text-indigo-700">Creada por</span>
              <span class="font-bold text-slate-800">{{ enfermeraMostrada }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Form Container (scrollable) -->
      <div class="min-h-0 flex-1 overflow-y-auto px-2.5 sm:px-4 pt-2 pb-2 custom-scrollbar bg-sky-50/80">
        <NewNoteForm
          ref="formRef"
          :pacientes="[patient]"
          :selected-patient="patient"
          :enfermera-prop="enfermeraMostrada"
          :initial-nota="nota"
          :nota-anterior="notaAnterior"
          :show-history-button="false"
          :campos-obligatorios="camposObligatorios"
          :rangos-vitales="rangosVitales"
          :is-read-only="!!nota?.isFirmada || !puedeEditarNota"
          :is-submitting="isSubmitting"
          @save="handleSave"
          @sign="handleSign"
        />
      </div>

    </div>
  </div>
  <VitalsHistoryModal
    :is-open="showVitalsHistory"
    :id-cuenta="patient.numCuenta || ''"
    :registros-temporales="registrosTemporalesNota"
    @close="showVitalsHistory = false"
  />
  <VitalsChartModal
    :is-open="showBasicVitals"
    :id-cuenta="patient.numCuenta || ''"
    :patient="patient"
    :registros-temporales="registrosTemporalesNota"
    @close="showBasicVitals = false"
  />
  <BalanceHidricoModal
    :is-open="showBalanceHidrico"
    :id-cuenta="patient.numCuenta || ''"
    :patient="patient"
    :id-nota="nota?.id"
    @close="showBalanceHidrico = false"
  />
  <KardexModal
    :is-open="showKardex"
    :id-cuenta="patient.numCuenta || ''"
    :patient="patient"
    @close="showKardex = false"
  />
  <NursingNotesHistoryModal
    :is-open="showNursingHistory"
    :patient="patient"
    :notas="notasHistoricas"
    :current-note-id="nota?.id"
    @close="showNursingHistory = false"
  />
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { PlusCircle, X, Clock, Pencil, ClipboardList, Plus, Book, Activity, Printer, Droplet, History } from 'lucide-vue-next'
import type { Patient, NotaEnfermeria } from '@/types'
import NewNoteForm from './NewNoteForm.vue'
import VitalsHistoryModal from '@/modules/vitales/components/VitalsHistoryModal.vue'
import VitalsChartModal from '@/modules/vitales/components/VitalsChartModal.vue'
import BalanceHidricoModal from '@/modules/balance-hidrico/components/BalanceHidricoModal.vue'
import KardexModal from '@/modules/kardex/components/KardexModal.vue'
import NursingNotesHistoryModal from './NursingNotesHistoryModal.vue'
import { printNotaSoapie } from '../printNotaSoapie'

const formRef = ref<InstanceType<typeof NewNoteForm> | null>(null)
const showVitalsHistory = ref(false)
const showBasicVitals = ref(false)
const showBalanceHidrico = ref(false)
const showKardex = ref(false)
const showNursingHistory = ref(false)
const nursingHistoryButton = ref<HTMLButtonElement | null>(null)
const printError = ref('')

const props = withDefaults(defineProps<{
  isOpen: boolean
  patient: Patient
  noteNumber: number
  nota?: NotaEnfermeria
  // Nota más reciente del paciente, para heredar el plan de cuidados al crear
  // una nota nueva (el formulario la ignora cuando se está editando `nota`).
  notaAnterior?: NotaEnfermeria | null
  notasHistoricas?: NotaEnfermeria[]
  isSubmitting?: boolean
  // Signos vitales que exige el servicio seleccionado.
  camposObligatorios?: string[]
  rangosVitales?: Record<string, import('../vitalesConfig').RangoVital>
}>(), {
  notasHistoricas: () => [],
})

watch(showNursingHistory, async isOpen => {
  if (isOpen || !props.isOpen) return
  await nextTick()
  nursingHistoryButton.value?.focus()
})

watch(() => props.isOpen, isOpen => {
  if (!isOpen) showNursingHistory.value = false
})

const emit = defineEmits<{
  close: []
  save: [nota: NotaEnfermeria]
  sign: [nota: NotaEnfermeria]
  'refresh-history': []
}>()

// --- Header Logic ---
const enfermera = ref(sessionStorage.getItem('empleadoLogueado') || sessionStorage.getItem('usuarioLogueado') || 'SIN USUARIO')
const enfermeraMostrada = ref('')
const fechaHoraActual = ref("")
let timer: any

const edadPacienteTexto = computed(() => {
  const desc = (props.patient.edadDescripcion || '').trim()
  return desc ? `${props.patient.edad} ${desc}` : `${props.patient.edad} años`
})

const puedeEditarNota = computed(() => {
  if (!props.nota) return true
  const idEmpleadoActual = sessionStorage.getItem('idEmpleado')
  return Boolean(
    idEmpleadoActual
    && props.nota.idEmpleado != null
    && String(props.nota.idEmpleado) === idEmpleadoActual,
  )
})

// Arreglo estable: evita que el reloj (que re-renderiza cada segundo) entregue
// una referencia nueva y dispare recargas en los modales de vitales.
const registrosTemporalesNota = computed(() => props.nota?.historialTemporalSignosVitales || [])

function openNursingHistory() {
  showNursingHistory.value = true
  emit('refresh-history')
}

const updateClock = () => {
  const now = new Date()
  fechaHoraActual.value = now.toLocaleString('es-ES', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

onMounted(() => {
  enfermeraMostrada.value = props.nota?.enfermera || enfermera.value
  updateClock()
  timer = setInterval(updateClock, 1000)
})

onUnmounted(() => clearInterval(timer))


function handleSave(nota: NotaEnfermeria) {
  nota.enfermera = enfermeraMostrada.value
  const savedId = sessionStorage.getItem('idEmpleado')
  if (savedId) {
    nota.idEmpleado = (nota as any).idEmpleado || savedId
  }
  emit('save', nota)
}

function handleSign(nota: NotaEnfermeria) {
  nota.enfermera = enfermeraMostrada.value
  emit('sign', nota)
}

function handlePrint() {
  if (!props.nota) return
  printError.value = ''
  try {
    if (!printNotaSoapie(props.nota, props.patient)) {
      printError.value = 'El navegador bloqueó la ventana de impresión. Habilite las ventanas emergentes para este sitio e intente de nuevo.'
    }
  } catch (error) {
    printError.value = error instanceof Error ? error.message : 'No se pudo preparar la nota para impresión.'
  }
}

function handleClearVitals() {
  if (formRef.value) {
    formRef.value.clearVitals()
  }
}
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 5px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #e2e8f0;
  border-radius: 10px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #cbd5e1;
}
</style>
