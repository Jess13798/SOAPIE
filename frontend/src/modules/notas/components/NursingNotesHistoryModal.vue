<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[230] flex items-center justify-center bg-slate-950/60 p-3 sm:p-5"
      @keydown.esc.stop.prevent="emit('close')"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="nursing-notes-history-title"
        class="flex h-[88vh] w-full max-w-7xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
      >
        <header class="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div class="min-w-0">
            <h2 id="nursing-notes-history-title" class="truncate text-sm font-black uppercase tracking-wide text-slate-900">
              Historial de notas de enfermería
            </h2>
            <p class="mt-1 truncate text-xs text-slate-600">{{ patientName }}</p>
          </div>
          <button
            ref="closeButton"
            type="button"
            aria-label="Cerrar historial de notas"
            class="shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600"
            @click="emit('close')"
          >
            Cerrar
          </button>
        </header>

        <main class="flex min-h-0 flex-1 flex-col md:flex-row">
          <aside class="flex max-h-[42%] min-h-0 w-full shrink-0 flex-col border-b border-slate-200 md:max-h-none md:w-[340px] md:border-b-0 md:border-r">
            <div class="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5">
              <h3 class="text-[11px] font-black uppercase tracking-wide text-slate-700">Notas registradas</h3>
              <span role="status" class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                {{ patientNotes.length }}
              </span>
            </div>

            <div v-if="patientNotes.length" class="min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5">
              <button
                v-for="(nota, index) in patientNotes"
                :key="nota.id"
                type="button"
                :aria-pressed="selectedNote?.id === nota.id"
                :aria-label="`Ver nota ${patientNotes.length - index}, ${nota.servicio || 'servicio no registrado'}, ${formatDate(nota.fecha)}`"
                class="w-full rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600"
                :class="selectedNote?.id === nota.id
                  ? 'border-sky-300 bg-sky-50 shadow-sm'
                  : 'border-slate-200 bg-slate-50 hover:border-sky-200 hover:bg-sky-50/60'"
                @click="selectedNoteId = nota.id"
              >
                <span class="flex items-start gap-2.5">
                  <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-black text-white">
                    {{ patientNotes.length - index }}
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-[11px] font-bold uppercase text-slate-800">
                      {{ nota.enfermera || 'Enfermero/a no registrado' }}
                    </span>
                    <span class="mt-1 block text-[10px] font-semibold text-slate-600">
                      INICIO&nbsp; {{ formatDate(nota.fecha) }} &nbsp;{{ formatHour(nota.hora) }}
                    </span>
                    <span class="mt-0.5 block text-[10px] font-bold" :class="nota.isFirmada ? 'text-emerald-700' : 'text-amber-700'">
                      FIN&nbsp;
                      {{ nota.isFirmada ? `${formatDate(nota.fechaFirmada || nota.fecha)} ${formatHour(nota.horaFirmada || nota.hora)}` : 'Pendiente de firma' }}
                    </span>
                    <span class="mt-1 block truncate text-[10px] text-slate-500">
                      {{ serviceLabel(nota) }} · Cuenta {{ nota.idCuenta || '—' }}
                    </span>
                  </span>
                  <span
                    class="mt-1 h-2 w-2 shrink-0 rounded-full"
                    :class="nota.isFirmada ? 'bg-emerald-500' : 'bg-amber-500'"
                    :title="nota.isFirmada ? 'Nota firmada' : 'Nota pendiente de firma'"
                  ></span>
                </span>
              </button>
            </div>

            <p v-else role="status" class="m-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-8 text-center text-xs text-slate-600">
              No hay notas anteriores registradas para este paciente.
            </p>
          </aside>

          <section
            aria-label="Detalle de la nota seleccionada"
            aria-live="polite"
            class="min-h-0 flex-1 overflow-y-auto bg-slate-100 p-3 sm:p-5"
          >
            <article v-if="selectedNote" class="mx-auto max-w-4xl border border-slate-200 bg-white px-5 py-6 shadow-sm sm:px-8 sm:py-8">
              <header class="border-b-2 border-slate-800 pb-4">
                <p class="text-center text-lg font-black uppercase tracking-widest text-slate-900">Nota de enfermería</p>
                <p class="mt-1 text-center text-xs font-semibold uppercase text-slate-600">
                  {{ serviceLabel(selectedNote) }}
                  <span v-if="serviceContext(selectedNote)"> · {{ serviceContext(selectedNote) }}</span>
                </p>
                <div class="mt-4 grid grid-cols-1 gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                  <p><strong>Paciente:</strong> {{ patientName }}</p>
                  <p><strong>Cuenta:</strong> {{ selectedNote.idCuenta || 'No registrada' }}</p>
                  <p><strong>Enfermero/a:</strong> {{ selectedNote.enfermera || 'No registrado/a' }}</p>
                  <p><strong>Fecha:</strong> {{ formatDate(selectedNote.fecha) }} · {{ formatHour(selectedNote.hora) }}</p>
                  <p><strong>Turno:</strong> {{ selectedNote.turno === 'noche' ? 'Noche' : 'Día' }}</p>
                  <p>
                    <strong>Estado:</strong>
                    <span :class="selectedNote.isFirmada ? 'text-emerald-700' : 'text-amber-700'">
                      {{ selectedNote.isFirmada ? 'Firmada' : 'Pendiente de firma' }}
                    </span>
                  </p>
                </div>
              </header>

              <section v-if="selectedVitals.length" class="border-b border-slate-200 py-4">
                <h3 class="mb-2 text-xs font-black uppercase tracking-wide text-slate-800">Signos vitales</h3>
                <div class="grid grid-cols-2 gap-x-5 gap-y-1 text-xs sm:grid-cols-3">
                  <p v-for="vital in selectedVitals" :key="vital.label">
                    <strong>{{ vital.label }}:</strong> {{ vital.value }}
                  </p>
                </div>
              </section>

              <section class="space-y-4 py-4">
                <div v-for="seccion in selectedSections" :key="seccion.label">
                  <h3 class="text-xs font-black uppercase tracking-wide text-slate-800">{{ seccion.label }}</h3>
                  <p class="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                    {{ seccion.contenido || 'Sin información registrada.' }}
                  </p>
                  <template v-if="seccion.label === 'P · Plan'">
                    <p v-if="selectedPainFace" class="mt-2 flex items-center gap-1.5 text-xs font-semibold text-sky-800">
                      <WongBakerFace :score="selectedPainFace.score" size-class="h-4 w-4" />
                      Dolor inicial (Wong-Baker): {{ selectedPainFace.score }}/10 — {{ selectedPainFace.meaning }}
                    </p>
                    <div v-if="selectedNote?.serviciosPlanificados?.length" class="mt-2">
                      <h4 class="text-xs font-bold text-slate-800">Servicios CPT planificados</h4>
                      <ul class="mt-1 space-y-1 text-xs text-slate-700">
                        <li v-for="servicio in selectedNote.serviciosPlanificados" :key="servicio.id">
                          <strong>{{ servicio.codigo }}</strong> — {{ servicio.nombre }}
                          · <strong>Cantidad:</strong> {{ servicio.cantidad }}
                          · <strong>CIE-10:</strong> {{ servicio.codigoCIE10 || 'No registrado' }}
                        </li>
                      </ul>
                    </div>
                  </template>
                  <template v-else-if="seccion.label === 'E · Evaluación'">
                    <p v-if="selectedEvalPainFace" class="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                      <WongBakerFace :score="selectedEvalPainFace.score" size-class="h-4 w-4" />
                      Dolor final (Wong-Baker): {{ selectedEvalPainFace.score }}/10 — {{ selectedEvalPainFace.meaning }}
                    </p>
                  </template>
                </div>
              </section>

              <section v-if="selectedNote.planCuidados?.length" class="border-t border-slate-200 py-4">
                <h3 class="mb-2 text-xs font-black uppercase tracking-wide text-slate-800">Plan de cuidados</h3>
                <ul class="list-inside list-disc space-y-1 text-sm text-slate-700">
                  <li v-for="plan in selectedNote.planCuidados" :key="plan.idNANDA">
                    <strong>{{ plan.codigoNANDA }}</strong> · {{ plan.diagnostico }}
                    <p v-if="plan.comentario" class="ml-5 mt-0.5 whitespace-pre-wrap text-xs">{{ plan.comentario }}</p>
                  </li>
                </ul>
              </section>

              <dl v-if="selectedAdditionalFields.length" class="grid grid-cols-1 gap-3 border-t border-slate-200 py-4 sm:grid-cols-2">
                <div v-for="campo in selectedAdditionalFields" :key="campo.label">
                  <dt class="text-xs font-black uppercase tracking-wide text-slate-800">{{ campo.label }}</dt>
                  <dd class="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{{ campo.contenido }}</dd>
                </div>
              </dl>
            </article>

            <div v-else class="flex h-full min-h-40 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
              <p class="text-sm text-slate-600">
                {{ patientNotes.length ? 'Selecciona una nota de la lista para verla aquí.' : 'No hay notas para mostrar.' }}
              </p>
            </div>
          </section>
        </main>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { NotaEnfermeria, Patient } from '@/types'
import WongBakerFace from './WongBakerFace.vue'
import { extractWongBakerScore, removeWongBakerMarker, wongBakerFace } from '../wongBaker'

const props = defineProps<{
  isOpen: boolean
  patient: Patient
  notas: NotaEnfermeria[]
  currentNoteId?: string
}>()

const emit = defineEmits<{ close: [] }>()
const closeButton = ref<HTMLButtonElement | null>(null)
const selectedNoteId = ref<string | null>(null)

const patientName = computed(() =>
  props.patient.nombreCompleto || `${props.patient.nombre} ${props.patient.apellido}`.trim(),
)

const patientNotes = computed(() =>
  props.notas
    .filter(nota => String(nota.pacienteId) === String(props.patient.id))
    .filter(nota => nota.id !== props.currentNoteId)
    .filter(nota => nota.estadoGuardado !== 'temporal' && nota.estadoGuardado !== 'cambios-pendientes')
    .sort((a, b) => timestamp(b) - timestamp(a)),
)

const selectedNote = computed(() =>
  patientNotes.value.find(nota => nota.id === selectedNoteId.value) || patientNotes.value[0] || null,
)

const selectedSections = computed(() => selectedNote.value ? secciones(selectedNote.value) : [])
const selectedVitals = computed(() => selectedNote.value ? vitales(selectedNote.value) : [])
const selectedAdditionalFields = computed(() => selectedNote.value ? camposAdicionales(selectedNote.value) : [])
const selectedPainFace = computed(() => {
  const nota = selectedNote.value
  if (!nota) return null
  return wongBakerFace(nota.wongBakerInicio ?? nota.wongBakerScore ?? extractWongBakerScore(nota.plan || ''))
})
const selectedEvalPainFace = computed(() => {
  const nota = selectedNote.value
  if (!nota) return null
  return wongBakerFace(nota.wongBakerEvaluacion ?? null)
})

watch(
  () => props.isOpen,
  async isOpen => {
    if (!isOpen) return
    selectedNoteId.value = patientNotes.value[0]?.id ?? null
    await nextTick()
    closeButton.value?.focus()
  },
  { flush: 'post' },
)

watch(patientNotes, notes => {
  if (!notes.some(nota => nota.id === selectedNoteId.value)) {
    selectedNoteId.value = notes[0]?.id ?? null
  }
})

function timestamp(nota: NotaEnfermeria) {
  const parsed = Date.parse(`${nota.fecha}T${nota.hora || '00:00:00'}`)
  return Number.isNaN(parsed) ? 0 : parsed
}

function formatDate(fecha?: string) {
  const value = String(fecha || '')
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) return `${match[3]}/${match[2]}/${match[1]}`
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value || '—' : parsed.toLocaleDateString('es-PE')
}

function formatHour(hora?: string) {
  const value = String(hora || '')
  const match = value.match(/^(\d{1,2}):(\d{2})/)
  if (!match) return value || '—'
  const hour = Number(match[1])
  if (hour < 0 || hour > 23) return value
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`
}

function serviceLabel(nota: NotaEnfermeria) {
  return nota.servicio?.trim() || (nota.servicioId ? `Servicio ${nota.servicioId}` : 'Servicio no registrado')
}

function serviceContext(nota: NotaEnfermeria) {
  if (nota.servicioId == null || props.patient.servicioId == null) return ''
  return Number(nota.servicioId) === Number(props.patient.servicioId) ? 'Servicio actual' : 'Otro servicio'
}

function secciones(nota: NotaEnfermeria) {
  return [
    { label: 'S · Subjetivo', contenido: nota.subjetivo },
    { label: 'O · Objetivo', contenido: nota.objetivo },
    { label: 'A · Análisis', contenido: nota.analisis },
    { label: 'P · Plan', contenido: removeWongBakerMarker(nota.plan || '') },
    { label: 'I · Intervención', contenido: nota.intervencion },
    { label: 'E · Evaluación', contenido: nota.evaluacion },
  ]
}

function vitales(nota: NotaEnfermeria) {
  const signos = nota.signosVitales
  if (!signos) return []

  return [
    { label: 'Presión arterial', value: signos.presionArterial },
    { label: 'Frec. cardíaca', value: signos.frecuenciaCardiaca },
    { label: 'Frec. respiratoria', value: signos.frecuenciaRespiratoria },
    { label: 'Temperatura', value: signos.temperatura },
    { label: 'Saturación', value: signos.saturacionOxigeno },
    { label: 'Peso', value: signos.peso },
    { label: 'Talla', value: signos.talla },
    { label: 'Hemoglucotest', value: signos.hemoglucotest ?? signos.glucosa },
  ].filter(signo => signo.value != null && String(signo.value).trim() !== '')
}

function camposAdicionales(nota: NotaEnfermeria) {
  return [
    { label: 'Antecedentes', contenido: nota.antecedentes },
    { label: 'Diagnósticos', contenido: nota.diagnosticos },
    { label: 'Farmacia', contenido: nota.farmacia },
    { label: 'Laboratorio', contenido: nota.laboratorio },
    { label: 'Imágenes', contenido: nota.imagen },
  ].filter(campo => Boolean(campo.contenido?.trim()))
}
</script>
