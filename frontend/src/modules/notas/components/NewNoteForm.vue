<!-- Propósito: Componente visual del módulo "notas". -->

<template>
  <!-- Layout flex con cuerpo desplazable independiente y pie fijo fuera del scroll:
       así la barra de Firmar/Guardar nunca tapa las últimas líneas de los cuadros SOAPIE. -->
  <div class="flex flex-1 min-h-0 flex-col bg-sky-50/80">
    <!-- Toast notification -->
    <Transition name="toast">
      <div
        v-if="toast.show"
        role="alert"
        aria-live="assertive"
        :class="[
          'fixed top-4 right-4 z-[210] flex max-w-[calc(100vw-2rem)] items-start gap-2 rounded-lg border px-4 py-3 text-sm font-semibold leading-relaxed shadow-2xl',
          toast.type === 'success'
            ? 'border-emerald-700 bg-emerald-600 text-white'
            : 'border-red-800 bg-red-700 text-white'
        ]"
      >
        <CheckCircle v-if="toast.type === 'success'" class="mt-0.5 h-4 w-4 shrink-0" />
        <AlertCircle v-else class="mt-0.5 h-4 w-4 shrink-0" />
        <span>{{ toast.message }}</span>
      </div>
    </Transition>

    <!-- Simulación del flujo de firma electrónica -->
    <Teleport to="body">
      <div
        v-if="signFlowOpen"
        class="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        @keydown.esc="cancelSign"
      >
        <section
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="sign-simulation-title"
          aria-describedby="sign-simulation-message"
          class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        >
          <div class="mb-5 flex items-center gap-3">
            <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <CreditCard v-if="signStage === 'insert-card'" class="h-6 w-6" />
              <KeyRound v-else class="h-6 w-6" />
            </div>
            <div>
              <p class="text-[10px] font-black uppercase tracking-widest text-sky-700">Firma electrónica · Demostración</p>
              <h2 id="sign-simulation-title" class="text-lg font-black text-slate-900">
                {{ signStage === 'insert-card' ? 'Inserte el DNI electrónico' : 'Ingrese el PIN de demostración' }}
              </h2>
            </div>
          </div>

          <template v-if="signStage === 'insert-card'">
            <div class="rounded-xl border border-sky-200 bg-sky-50 p-4">
              <div class="flex items-center gap-3">
                <CreditCard class="h-8 w-8 shrink-0 text-sky-700" />
                <p id="sign-simulation-message" class="text-sm leading-relaxed text-slate-700">
                  Conecte el lector e inserte su DNI electrónico para continuar con la firma de la nota.
                </p>
              </div>
            </div>
            <p class="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
              Simulación visual: no se conecta a un lector ni se validan certificados. No ingrese su PIN real.
            </p>
          </template>

          <form v-else @submit.prevent="submitDemoPin">
            <p id="sign-simulation-message" class="mb-4 text-sm leading-relaxed text-slate-600">
              En un sistema real, el PIN se valida de forma segura con el DNI electrónico. Para esta demostración use el PIN ficticio <strong>1234</strong>.
            </p>
            <label for="demo-sign-pin" class="mb-1 block text-xs font-bold text-slate-700">PIN ficticio</label>
            <input
              id="demo-sign-pin"
              v-model="demoPin"
              type="password"
              inputmode="numeric"
              autocomplete="off"
              maxlength="8"
              pattern="[0-9]*"
              autofocus
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-base tracking-[0.3em] outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              placeholder="Ingrese 1234"
              aria-describedby="demo-pin-hint"
            />
            <p id="demo-pin-hint" class="mt-1 text-xs text-slate-500">El PIN solo se usa para esta simulación y no se guarda.</p>
            <p v-if="demoPinError" role="alert" class="mt-2 text-sm font-semibold text-red-700">
              {{ demoPinError }}
            </p>
          </form>

          <div class="mt-6 flex justify-end gap-3">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100"
              @click="cancelSign"
            >
              Cancelar
            </button>
            <button
              v-if="signStage === 'insert-card'"
              type="button"
              class="rounded-lg bg-sky-700 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-sky-800"
              @click="insertDemoCard"
            >
              Simular inserción
            </button>
            <button
              v-else
              type="button"
              class="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-800"
              @click="submitDemoPin"
            >
              Firmar nota
            </button>
          </div>
        </section>
      </div>
    </Teleport>

    <!-- Cuerpo desplazable del formulario -->
    <div
      class="min-h-0 flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-3 px-3 sm:px-4 py-3"
      style="overflow-anchor: none;"
    >
    <!-- Alerta naranja de secciones pendientes al abrir una ficha incompleta -->
    <div
      v-if="props.initialNota && !props.initialNota.isFirmada && soapieFaltantes.length > 0"
      role="status"
      class="flex items-start gap-2.5 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2.5 text-xs font-semibold text-orange-900 shadow-2xs"
    >
      <AlertCircle class="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
      <span>
        Ficha incompleta: falta rellenar <strong>{{ soapieFaltantes.join(', ') }}</strong> antes de poder firmar.
      </span>
    </div>

    <div v-if="selectedPatient && showHistoryButton" class="flex justify-end">
      <button
        ref="nursingHistoryTrigger"
        type="button"
        aria-haspopup="dialog"
        :aria-expanded="showNursingHistory"
        class="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs font-bold text-sky-800 shadow-sm transition-colors hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600"
        @click="openNursingHistory"
      >
        Ver notas anteriores del paciente
      </button>
    </div>

    <!-- Fila de Signos Vitales -->
    <VitalsGrid
      :form="form"
      :read-only="isReadOnly"
      :campos-obligatorios="camposObligatorios"
      :rangos-vitales="rangosVitales"
    />

    <!-- SOAPIE -->
    <SoapieEditor
      v-model:section="activeTab"
      v-model:pain-score="painScore"
      v-model:eval-pain-score="evalPainScore"
      :form="form"
      :read-only="isReadOnly"
      :permite-editar-analisis="true"
    >
      <template #after-a>
        <SoapieCarePlanSelector
          v-model="planCuidados"
          section="a"
          :disabled="isReadOnly"
        />
      </template>
      <template #after-p>
        <ServicioPlanSelector
          v-model="serviciosPlanificados"
          :disabled="isReadOnly"
          :id-cuenta-atencion="props.initialNota?.idCuenta || props.selectedPatient?.numCuenta"
          :id-empleado="props.initialNota?.idEmpleado || undefined"
          :id-servicio="props.selectedPatient?.servicioId || undefined"
        />
      </template>
    </SoapieEditor>

    </div>

    <!-- Pie del Formulario / Botones de Acción (siempre visible debajo del área con scroll) -->
    <footer class="modal-footer shrink-0 z-10 py-2.5 px-3 sm:px-4 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-end items-center gap-2.5 sm:gap-3 rounded-b-xl">
      <template v-if="!isReadOnly">
        <button 
          @click="startSignFlow"
          :disabled="isSubmitting"
          class="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 sm:px-6 py-2.5 sm:py-2 text-xs font-bold text-white hover:bg-blue-700 transition-all shadow-md shadow-blue-200 active:scale-95 disabled:cursor-wait disabled:opacity-60"
        >
          <CheckCircle class="h-4 w-4" />
          Firmar
        </button>
        <button 
          @click="() => handleSubmit(false)"
          :disabled="isSubmitting"
          class="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg bg-green-600 px-5 sm:px-6 py-2.5 sm:py-2 text-xs font-bold text-white hover:bg-green-700 transition-all shadow-md shadow-green-200 active:scale-95 disabled:cursor-wait disabled:opacity-60"
        >
          <Save class="h-4 w-4" />
          {{ initialNota ? 'Modificar' : 'Guardar Nota' }}
        </button>
      </template>
      <div v-else class="flex items-center gap-2 px-4 py-2 text-xs font-black text-slate-400 bg-slate-100 rounded-lg uppercase tracking-widest italic">
        <CheckCircle class="h-4 w-4 text-emerald-500" />
        {{ initialNota?.isFirmada ? 'Nota Firmada (Solo Lectura)' : 'Nota Pendiente (Solo Lectura)' }}
      </div>
    </footer>

    <NursingNotesHistoryModal
      v-if="selectedPatient && showHistoryButton"
      :is-open="showNursingHistory"
      :patient="selectedPatient"
      :notas="notasHistoricas"
      :current-note-id="initialNota?.id"
      @close="showNursingHistory = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, computed, nextTick } from 'vue'
import { Save, CheckCircle, AlertCircle, CreditCard, KeyRound } from 'lucide-vue-next'
import type { Patient, NotaEnfermeria, PlanCuidadoNota, ServicioPlanificado } from '@/types'
import VitalsGrid from './VitalsGrid.vue'
import SoapieEditor from './SoapieEditor.vue'
import SoapieCarePlanSelector from './SoapieCarePlanSelector.vue'
import ServicioPlanSelector from './ServicioPlanSelector.vue'
import NursingNotesHistoryModal from './NursingNotesHistoryModal.vue'
import { extractWongBakerScore, removeWongBakerMarker, type WongBakerScore } from '../wongBaker'
import { CAMPOS_OBLIGATORIOS_POR_DEFECTO, type RangoVital } from '../vitalesConfig'
import {
  NIC_BLOQUE_TITULO,
  NOC_BLOQUE_TITULO,
  NOC_EVALUACION_BLOQUE_TITULO,
  NOC_META_MARCADOR,
  NOC_RESULTADO_MARCADOR,
  hidratarPlanCuidados,
  lineasIntervenciones,
} from '../planCuidados'

const props = withDefaults(defineProps<{
  pacientes: Patient[]
  selectedPatient: Patient | null
  enfermeraProp?: string
  initialNota?: NotaEnfermeria
  // Nota más reciente del paciente. Solo se usa al crear una nota NUEVA, para
  // precargar el plan de cuidados (NANDA/NOC/NIC) del turno anterior.
  notaAnterior?: NotaEnfermeria | null
  notasHistoricas?: NotaEnfermeria[]
  showHistoryButton?: boolean
  isReadOnly?: boolean
  isSubmitting?: boolean
  // Signos vitales que exige el servicio actual (los define el backend).
  camposObligatorios?: string[]
  rangosVitales?: Record<string, RangoVital>
}>(), {
  camposObligatorios: () => [...CAMPOS_OBLIGATORIOS_POR_DEFECTO],
  rangosVitales: () => ({}),
  notasHistoricas: () => [],
  showHistoryButton: true,
})

const emit = defineEmits<{
  save: [nota: NotaEnfermeria]
  sign: [nota: NotaEnfermeria]
  'refresh-history': []
}>()

// --- State ---
const toast = ref<{ show: boolean; message: string; type: 'success' | 'error' }>({
  show: false,
  message: '',
  type: 'success',
})
const signFlowOpen = ref(false)
const signStage = ref<'insert-card' | 'pin'>('insert-card')
const demoPin = ref('')
const demoPinError = ref('')
const showNursingHistory = ref(false)
const nursingHistoryTrigger = ref<HTMLButtonElement | null>(null)

function openNursingHistory() {
  showNursingHistory.value = true
  emit('refresh-history')
}

watch(showNursingHistory, async isOpen => {
  if (isOpen) return
  await nextTick()
  nursingHistoryTrigger.value?.focus()
})

const defaultForm = () => ({
  peso: props.initialNota?.signosVitales?.peso ?? "",
  talla: props.initialNota?.signosVitales?.talla ?? "",
  pCefalico: props.initialNota?.signosVitales?.pCefalico ?? "",
  pAbdominal: props.initialNota?.signosVitales?.pAbdominal ?? "",
  hemoglucotest: props.initialNota?.signosVitales?.hemoglucotest ?? props.initialNota?.signosVitales?.glucosa ?? "",
  presionArterial: props.initialNota?.signosVitales?.presionArterial ?? "",
  frecuenciaCardiaca: props.initialNota?.signosVitales?.frecuenciaCardiaca ?? "",
  frecuenciaRespiratoria: props.initialNota?.signosVitales?.frecuenciaRespiratoria ?? "",
  temp: props.initialNota?.signosVitales?.temperatura ?? "",
  spo2: props.initialNota?.signosVitales?.saturacionOxigeno ?? "",
  s: props.initialNota?.subjetivo || "", 
  o: props.initialNota?.objetivo || "", 
  a: textoLibre(props.initialNota?.analisis || "", 'DIAGNOSTICOS NANDA'),
  p: textoLibre(removeWongBakerMarker(props.initialNota?.plan || ""), NOC_BLOQUE_TITULO),
  i: textoLibre(props.initialNota?.intervencion || "", NIC_BLOQUE_TITULO),
  e: textoLibre(props.initialNota?.evaluacion || "", NOC_EVALUACION_BLOQUE_TITULO),
  antecedentes: props.initialNota?.antecedentes || "", 
  diagnosticos: props.initialNota?.diagnosticos || "", 
  farmacia: props.initialNota?.farmacia || "", 
  laboratorio: props.initialNota?.laboratorio || "", 
  imagen: props.initialNota?.imagen || "",
})

const form = reactive(defaultForm())

// Lista reactiva de secciones SOAPIE vacías para avisar al enfermero al editar un borrador.
const soapieFaltantes = computed(() => {
  const faltantes: string[] = []
  if (!form.s.trim()) faltantes.push('Subjetivo (S)')
  if (!form.o.trim()) faltantes.push('Objetivo (O)')
  if (!form.a.trim()) faltantes.push('Análisis (A)')
  if (!form.p.trim()) faltantes.push('Plan (P)')
  if (!form.i.trim()) faltantes.push('Intervención (I)')
  if (!form.e.trim()) faltantes.push('Evaluación (E)')
  return faltantes
})
// Sección SOAPIE activa. La maneja SoapieEditor (v-model:section) y la usa el
// selector de plan de cuidados para saber a qué sección agregar el NANDA/NOC/NIC.
const activeTab = ref<'s' | 'o' | 'a' | 'p' | 'i' | 'e' | null>(null)
const painScore = ref<WongBakerScore | null>(
  props.initialNota?.wongBakerInicio ?? props.initialNota?.wongBakerScore ?? extractWongBakerScore(props.initialNota?.plan || ''),
)
const evalPainScore = ref<WongBakerScore | null>(
  props.initialNota?.wongBakerEvaluacion ?? null,
)
// En una nota nueva el Análisis comienza vacío. Los datos de la nota anterior
// no se heredan; el buscador NANDA es una ayuda opcional.
const planCuidados = ref<PlanCuidadoNota[]>(
  props.initialNota ? hidratarPlanCuidados(props.initialNota) : [],
)
const serviciosPlanificados = ref<ServicioPlanificado[]>(
  props.initialNota?.serviciosPlanificados ? [...props.initialNota.serviciosPlanificados] : [],
)
const draftId = ref(props.initialNota?.id || `n${Date.now()}`)

// El turno ya no se elige: el servidor lo deriva de la hora al guardar la
// nota. Aquí solo se muestra. Para una nota ya guardada se usa su turno; para
// una nueva, el de la sesión (que el backend derivó al iniciar sesión) o la
// hora local como respaldo.
function turnoDesdeSesion(): 'dia' | 'noche' {
  const guardado = sessionStorage.getItem('turno')
  if (guardado === 'dia' || guardado === 'noche') return guardado
  const hora = new Date().getHours()
  return hora >= 7 && hora < 19 ? 'dia' : 'noche'
}

const turnoMostrado = computed<'dia' | 'noche'>(() => {
  if (props.initialNota?.turno === 'noche') return 'noche'
  if (props.initialNota?.turno === 'dia') return 'dia'
  return turnoDesdeSesion()
})

const nombreEnfermeraActual = computed(() => {
  return props.enfermeraProp || sessionStorage.getItem('empleadoLogueado') || sessionStorage.getItem('usuarioLogueado') || 'Enfermero/a en turno'
})

function textoLibre(texto: string, titulo: string) {
  const marker = `\n\n[${titulo}]`
  return texto.split(marker)[0].trimEnd()
}

function bloqueEstructurado(texto: string, titulo: string, lineas: string[]) {
  const base = textoLibre(texto, titulo)
  if (!lineas.length) return base
  const marker = `\n\n[${titulo}]`
  return `${base}${marker}\n${lineas.join('\n')}`
}

// Los diagnósticos NANDA seleccionados se escriben solos en el texto de la
// sección Análisis (con su comentario), así quedan guardados aunque la
// enfermera no teclee nada en el textarea.
function lineasDiagnosticosNanda() {
  return planCuidados.value.map(item => {
    const comentario = item.comentario?.trim()
    return `NANDA ${item.codigoNANDA}: ${item.diagnostico}${comentario ? ` | Comentario: ${comentario}` : ''}`
  })
}

function lineasPlan() {
  const lineas: string[] = []
  for (const item of planCuidados.value) {
    for (const noc of item.noc || []) {
      if (!item.nocIds.includes(noc.id)) continue
      const meta = item.nocMetas?.[noc.id]?.trim()
      lineas.push(`NOC ${noc.codigo}: ${noc.resultado}${meta ? `${NOC_META_MARCADOR} ${meta}` : ''}`)
    }
    for (const nic of item.nic || []) {
      if (item.nicIds.includes(nic.id)) {
        lineas.push(`NIC ${nic.codigo}: ${nic.intervencion}`)
      }
    }
  }
  return lineas
}

function lineasEvaluacion() {
  const lineas: string[] = []
  for (const item of planCuidados.value) {
    for (const noc of item.noc || []) {
      if (!item.nocIds.includes(noc.id)) continue
      const resultado = item.nocEvaluaciones?.[noc.id]?.trim()
      if (resultado) lineas.push(`NOC ${noc.codigo}: ${noc.resultado}${NOC_RESULTADO_MARCADOR} ${resultado}`)
    }
  }
  return lineas
}

// Update form if initialNota changes (useful if the modal stays open but note changes)
watch(() => props.initialNota, (newNote) => {
  if (newNote) {
      draftId.value = newNote.id
    form.peso = newNote.signosVitales?.peso ?? ""
    form.talla = newNote.signosVitales?.talla ?? ""
    form.pCefalico = newNote.signosVitales?.pCefalico ?? ""
    form.pAbdominal = newNote.signosVitales?.pAbdominal ?? ""
    form.hemoglucotest = newNote.signosVitales?.hemoglucotest ?? newNote.signosVitales?.glucosa ?? ""
    form.presionArterial = newNote.signosVitales?.presionArterial ?? ""
    form.frecuenciaCardiaca = newNote.signosVitales?.frecuenciaCardiaca ?? ""
    form.frecuenciaRespiratoria = newNote.signosVitales?.frecuenciaRespiratoria ?? ""
    form.temp = newNote.signosVitales?.temperatura ?? ""
    form.spo2 = newNote.signosVitales?.saturacionOxigeno ?? ""
    form.s = newNote.subjetivo || ""
    form.o = newNote.objetivo || ""
    form.a = textoLibre(newNote.analisis || "", 'DIAGNOSTICOS NANDA')
    form.p = textoLibre(removeWongBakerMarker(newNote.plan || ""), NOC_BLOQUE_TITULO)
    painScore.value = newNote.wongBakerInicio ?? newNote.wongBakerScore ?? extractWongBakerScore(newNote.plan || '')
    evalPainScore.value = newNote.wongBakerEvaluacion ?? null
    form.i = textoLibre(newNote.intervencion || "", NIC_BLOQUE_TITULO)
    form.e = textoLibre(newNote.evaluacion || "", NOC_EVALUACION_BLOQUE_TITULO)
    form.antecedentes = newNote.antecedentes || ""
    form.diagnosticos = newNote.diagnosticos || ""
    form.farmacia = newNote.farmacia || ""
    form.laboratorio = newNote.laboratorio || ""
    form.imagen = newNote.imagen || ""
    planCuidados.value = hidratarPlanCuidados(newNote)
    serviciosPlanificados.value = [...(newNote.serviciosPlanificados || [])]
  }
  else {
    draftId.value = `n${Date.now()}`
    form.peso = ""
    form.talla = ""
    form.pCefalico = ""
    form.pAbdominal = ""
    form.hemoglucotest = ""
    form.presionArterial = ""
    form.frecuenciaCardiaca = ""
    form.frecuenciaRespiratoria = ""
    form.temp = ""
    form.spo2 = ""
    form.s = ""
    form.o = ""
    form.a = ""
    form.p = ""
    form.i = ""
    form.e = ""
    form.antecedentes = ""
    form.diagnosticos = ""
    form.farmacia = ""
    form.laboratorio = ""
    form.imagen = ""
    painScore.value = null
    evalPainScore.value = null
    planCuidados.value = []
    serviciosPlanificados.value = []
  }
  
}, { deep: true })

function showToast(message: string, type: 'success' | 'error') {
  toast.value = { show: true, message, type }
  setTimeout(() => { toast.value.show = false }, 3000)
}

function cancelSign() {
  signFlowOpen.value = false
  signStage.value = 'insert-card'
  demoPin.value = ''
  demoPinError.value = ''
}

function startSignFlow() {
  if (props.isSubmitting || props.isReadOnly) return
  signStage.value = 'insert-card'
  demoPin.value = ''
  demoPinError.value = ''
  signFlowOpen.value = true
}

function insertDemoCard() {
  signStage.value = 'pin'
  demoPin.value = ''
  demoPinError.value = ''
}

function submitDemoPin() {
  if (demoPin.value !== '1234') {
    demoPinError.value = 'PIN de demostración incorrecto. Ingrese 1234 para continuar.'
    return
  }
  cancelSign()
  handleSubmit(true, true)
}

function normalizedText(value: unknown) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim()
}

function normalizedVital(value: unknown) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  const numeric = Number(text)
  return Number.isFinite(numeric) ? String(numeric) : text
}

function vitalStateFromForm() {
  return {
    peso: normalizedVital(form.peso),
    talla: normalizedVital(form.talla),
    pCefalico: normalizedVital(form.pCefalico),
    pAbdominal: normalizedVital(form.pAbdominal),
    hemoglucotest: normalizedVital(form.hemoglucotest),
    presionArterial: normalizedVital(form.presionArterial),
    frecuenciaCardiaca: normalizedVital(form.frecuenciaCardiaca),
    frecuenciaRespiratoria: normalizedVital(form.frecuenciaRespiratoria),
    temperatura: normalizedVital(form.temp),
    saturacionOxigeno: normalizedVital(form.spo2),
  }
}

function vitalStateFromNota(nota?: NotaEnfermeria) {
  const vitals = nota?.signosVitales || {}
  return {
    peso: normalizedVital(vitals.peso),
    talla: normalizedVital(vitals.talla),
    pCefalico: normalizedVital(vitals.pCefalico),
    pAbdominal: normalizedVital(vitals.pAbdominal),
    hemoglucotest: normalizedVital(vitals.hemoglucotest ?? vitals.glucosa),
    presionArterial: normalizedVital(vitals.presionArterial),
    frecuenciaCardiaca: normalizedVital(vitals.frecuenciaCardiaca),
    frecuenciaRespiratoria: normalizedVital(vitals.frecuenciaRespiratoria),
    temperatura: normalizedVital(vitals.temperatura),
    saturacionOxigeno: normalizedVital(vitals.saturacionOxigeno),
  }
}

function normalizedPlan(items: PlanCuidadoNota[] = []) {
  return items.map(item => ({
    idNANDA: item.idNANDA,
    comentario: normalizedText(item.comentario),
    nocIds: [...(item.nocIds || [])].sort((a, b) => a - b),
    nicIds: [...(item.nicIds || [])].sort((a, b) => a - b),
    nicRealizadasIds: [...(item.nicRealizadasIds || [])].sort((a, b) => a - b),
    nocMetas: Object.fromEntries(Object.entries(item.nocMetas || {}).sort(([a], [b]) => Number(a) - Number(b))),
    nocEvaluaciones: Object.fromEntries(Object.entries(item.nocEvaluaciones || {}).sort(([a], [b]) => Number(a) - Number(b))),
  })).sort((a, b) => a.idNANDA - b.idNANDA)
}

function normalizedServicios(items: ServicioPlanificado[] = []) {
  return items
    .map(item => ({
      id: item.id,
      cantidad: item.cantidad || 1,
      idAtencionDiagnostico: item.idAtencionDiagnostico ?? null,
    }))
    .sort((a, b) => a.id - b.id)
}

function editableStateFromForm() {
  return {
    vitals: vitalStateFromForm(),
    subjetivo: normalizedText(form.s),
    objetivo: normalizedText(form.o),
    analisis: normalizedText(form.a),
    plan: normalizedText(form.p),
    painScore: painScore.value,
    intervencion: normalizedText(form.i),
    evaluacion: normalizedText(form.e),
    evalPainScore: evalPainScore.value,
    planCuidados: normalizedPlan(planCuidados.value),
    serviciosPlanificados: normalizedServicios(serviciosPlanificados.value),
  }
}

function editableStateFromNota(nota: NotaEnfermeria) {
  return {
    vitals: vitalStateFromNota(nota),
    subjetivo: normalizedText(nota.subjetivo),
    objetivo: normalizedText(nota.objetivo),
    analisis: normalizedText(textoLibre(nota.analisis || '', 'DIAGNOSTICOS NANDA')),
    plan: normalizedText(textoLibre(removeWongBakerMarker(nota.plan || ''), 'RESULTADOS NOC ESPERADOS Y NIC PLANIFICADAS')),
    painScore: nota.wongBakerInicio ?? nota.wongBakerScore ?? extractWongBakerScore(nota.plan || ''),
    intervencion: normalizedText(textoLibre(nota.intervencion || '', 'INTERVENCIONES NIC REALIZADAS')),
    evaluacion: normalizedText(textoLibre(nota.evaluacion || '', 'EVALUACION DE RESULTADOS NOC')),
    evalPainScore: nota.wongBakerEvaluacion ?? null,
    planCuidados: normalizedPlan(hidratarPlanCuidados(nota)),
    serviciosPlanificados: normalizedServicios(nota.serviciosPlanificados || []),
  }
}

// Nombres legibles de los signos vitales, solo para los mensajes de validación
// (las claves coinciden con las del formulario y las de VitalsGrid).
const etiquetasVitals: Record<string, string> = {
  peso: 'PESO', talla: 'TALLA', pCefalico: 'P. CEFÁLICO', pAbdominal: 'P. ABDOMINAL',
  hemoglucotest: 'HEMOGLUCOTEST', presionArterial: 'PRESIÓN ART.', frecuenciaCardiaca: 'FREC. CARD.', frecuenciaRespiratoria: 'FREC. RESP.',
  temp: 'TEMPERATURA', spo2: 'SAT. OXÍGENO'
}

// Etiquetas por clave del payload, para el mensaje de campos obligatorios.
const etiquetasVitalesConfig: Record<string, string> = {
  peso: 'PESO', talla: 'TALLA', pCefalico: 'P. CEFÁLICO', pAbdominal: 'P. ABDOMINAL',
  hemoglucotest: 'HEMOGLUCOTEST', presionArterial: 'PRESIÓN ART.',
  frecuenciaCardiaca: 'FREC. CARD.', frecuenciaRespiratoria: 'FREC. RESP.',
  temperatura: 'TEMPERATURA', saturacionOxigeno: 'SAT. OXÍGENO',
}

function validateVitales(isExistingNote: boolean, changedVitalFields: string[]) {
  const values: Record<string, string> = {
    peso: form.peso,
    talla: form.talla,
    pCefalico: form.pCefalico,
    pAbdominal: form.pAbdominal,
    hemoglucotest: form.hemoglucotest,
    frecuenciaCardiaca: form.frecuenciaCardiaca,
    frecuenciaRespiratoria: form.frecuenciaRespiratoria,
    temperatura: form.temp,
    saturacionOxigeno: form.spo2,
  }
  const decimalLimits: Record<string, number> = {
    peso: 999.99,
    talla: 999.99,
    pCefalico: 999.99,
    pAbdominal: 999.99,
    hemoglucotest: 999.99,
    temperatura: 99.99,
  }
  const fieldsToValidate = isExistingNote ? changedVitalFields : Object.keys(values)

  for (const field of fieldsToValidate) {
    const value = values[field]
    if (!value) continue

    if (field in decimalLimits) {
      if (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || Number(value) > decimalLimits[field]) {
        return `Revise el valor de ${etiquetasVitals[field === 'temperatura' ? 'temp' : field].toLowerCase()}; debe ser numérico y tener hasta dos decimales.`
      }
    } else if (field === 'saturacionOxigeno') {
      if (!/^\d{1,3}$/.test(value) || Number(value) > 100) {
        return 'La saturación de oxígeno debe ser un número entre 0 y 100%.'
      }
    } else if (!/^\d+$/.test(value)) {
      return 'La frecuencia cardiaca y respiratoria deben ser números enteros no negativos.'
    }

    const range = props.rangosVitales[field]
    const numericValue = Number(value)
    if (
      range
      && ((range.min !== undefined && numericValue < range.min)
        || (range.max !== undefined && numericValue > range.max))
    ) {
      return `${etiquetasVitalesConfig[field].toLowerCase()} debe estar entre ${range.min} y ${range.max}.`
    }
  }

  const pressureChanged = !isExistingNote || changedVitalFields.includes('presionArterial')
  if (pressureChanged && form.presionArterial) {
    const match = form.presionArterial.match(/^(\d{1,3})\/(\d{1,3})$/)
    if (!match || Number(match[1]) <= Number(match[2]) || Number(match[2]) === 0) {
      return 'La presión arterial debe tener formato sistólica/diastólica y la sistólica debe ser mayor.'
    }
    const range = props.rangosVitales.presionArterial
    const sistolica = Number(match[1])
    const diastolica = Number(match[2])
    if (
      range
      && ((range.sisMin !== undefined && sistolica < range.sisMin)
        || (range.sisMax !== undefined && sistolica > range.sisMax)
        || (range.diaMin !== undefined && diastolica < range.diaMin)
        || (range.diaMax !== undefined && diastolica > range.diaMax))
    ) {
      return `La presión arterial debe estar entre ${range.sisMin}/${range.diaMin} y ${range.sisMax}/${range.diaMax}.`
    }
  }
  return ''
}

function handleSubmit(shouldSign = false, signatureVerified = false) {
  if (!props.selectedPatient) {
    showToast('Seleccione un paciente antes de continuar.', 'error')
    return
  }

  if (props.isReadOnly || props.isSubmitting) return

  const isExistingNote = Boolean(props.initialNota && /^\d+$/.test(props.initialNota.id))
  // Solo se exigen los campos configurados para el servicio actual. Los demás
  // se pueden dejar vacíos (p. ej. presión arterial en hospitalización
  // pediátrica).
  const valoresPorCampo: Record<string, string> = {
    peso: form.peso,
    talla: form.talla,
    pCefalico: form.pCefalico,
    pAbdominal: form.pAbdominal,
    hemoglucotest: form.hemoglucotest,
    presionArterial: form.presionArterial,
    frecuenciaCardiaca: form.frecuenciaCardiaca,
    frecuenciaRespiratoria: form.frecuenciaRespiratoria,
    temperatura: form.temp,
    saturacionOxigeno: form.spo2,
  }
  const vitalesFaltantes = props.camposObligatorios
    .filter(campo => !String(valoresPorCampo[campo] || '').trim())
    .map(campo => etiquetasVitalesConfig[campo] || campo)
  if (!isExistingNote && vitalesFaltantes.length > 0) {
    showToast(`Complete los signos vitales obligatorios: ${vitalesFaltantes.join(', ')}.`, 'error')
    return
  }

  // Al guardar como borrador se permite dejar secciones SOAPIE pendientes
  // (ej. esperando resultados de laboratorio o evaluación), pero para FIRMAR
  // sí deben estar todas las secciones completas.
  if (shouldSign) {
    if (![form.s, form.o, form.a, form.p, form.i, form.e].every(value => value.trim())) {
      showToast('Complete todas las secciones del SOAPIE (S, O, A, P, I, E) antes de firmar la nota.', 'error')
      return
    }
  }

  // Las intervenciones marcadas como "no realizada" deben explicar el motivo:
  // es justamente el dato que permite ver por qué no se cumplió el plan.
  const nicSinMotivo = planCuidados.value.some(item =>
    (item.nic || []).some(nic =>
      (item.nicNoRealizadas && Object.prototype.hasOwnProperty.call(item.nicNoRealizadas, nic.id))
      && !(item.nicNoRealizadas?.[nic.id] || '').trim(),
    ),
  )
  if (nicSinMotivo) {
    showToast('Indique el motivo de cada intervención marcada como "No realizada".', 'error')
    return
  }

  const initialState = props.initialNota ? editableStateFromNota(props.initialNota) : null
  const currentState = editableStateFromForm()
  const vitalFields = Object.keys(currentState.vitals) as Array<keyof typeof currentState.vitals>
  const changedVitalFields = initialState
    ? vitalFields.filter(field => currentState.vitals[field] !== initialState.vitals[field])
    : vitalFields
  if (isExistingNote && changedVitalFields.length && !Object.values(currentState.vitals).some(Boolean)) {
    showToast('Registre al menos un signo vital para guardar una nueva toma.', 'error')
    return
  }
  const vitalValidationError = validateVitales(isExistingNote, changedVitalFields)
  if (vitalValidationError) {
    showToast(vitalValidationError, 'error')
    return
  }

  const noteHasChanges = !isExistingNote || !initialState || JSON.stringify(currentState) !== JSON.stringify(initialState)
  const signingChanges = shouldSign && !props.initialNota?.isFirmada
  if (!noteHasChanges && !signingChanges) {
    showToast('No hay cambios. No se guardó la nota ni se agregó una toma de signos vitales.', 'success')
    return
  }

  const now = new Date()

  let pacienteIdValue = ''
  const pacienteId = props.selectedPatient?.id
  if (pacienteId && pacienteId !== undefined && pacienteId !== null && pacienteId !== '' && pacienteId !== 'undefined') {
    pacienteIdValue = pacienteId
  } else {
    showToast('Error: No se ha seleccionado un paciente válido', 'error')
    return
  }
  
  const nota: NotaEnfermeria = {
    id: draftId.value,
    pacienteId: pacienteIdValue,
    fecha: props.initialNota?.fecha || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    hora: props.initialNota?.hora || `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    turno: turnoMostrado.value,
    tipo: props.initialNota?.tipo || 'valoracion',
    signosVitales: {
      temperatura: form.temp,
      saturacionOxigeno: form.spo2,
      presionArterial: form.presionArterial,
      frecuenciaCardiaca: form.frecuenciaCardiaca,
      frecuenciaRespiratoria: form.frecuenciaRespiratoria,
      peso: form.peso,
      talla: form.talla,
      pCefalico: form.pCefalico,
      pAbdominal: form.pAbdominal,
      hemoglucotest: form.hemoglucotest,
    },
    subjetivo: form.s,
    objetivo: form.o,
    analisis: normalizedText(form.a),
    plan: normalizedText(removeWongBakerMarker(form.p)),
    wongBakerScore: painScore.value,
    wongBakerInicio: painScore.value,
    intervencion: normalizedText(form.i),
    evaluacion: normalizedText(form.e),
    wongBakerEvaluacion: evalPainScore.value,
    antecedentes: form.antecedentes,
    diagnosticos: form.diagnosticos,
    farmacia: form.farmacia,
    laboratorio: form.laboratorio,
    imagen: form.imagen,
    planCuidados: planCuidados.value,
    serviciosPlanificados: serviciosPlanificados.value,
    enfermera: props.initialNota?.enfermera || nombreEnfermeraActual.value,
    isFirmada: shouldSign || props.initialNota?.isFirmada
  }

  if (shouldSign) {
    if (signatureVerified) {
      emit('sign', nota)
    } else {
      startSignFlow()
    }
  } else {
    emit('save', nota)
  }
}

function clearVitals() {
  form.peso = ""
  form.talla = ""
  form.pCefalico = ""
  form.pAbdominal = ""
  form.hemoglucotest = ""
  form.presionArterial = ""
  form.frecuenciaCardiaca = ""
  form.frecuenciaRespiratoria = ""
  form.temp = ""
  form.spo2 = ""
}

defineExpose({
  clearVitals
})
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar { width: 5px; }
.custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
.custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }

.toast-enter-active, .toast-leave-active {
  transition: all 0.3s ease;
}
.toast-enter-from, .toast-leave-to {
  opacity: 0;
  transform: translateX(20px);
}

@media print {
  .modal-footer { display: none; }
}
</style>
