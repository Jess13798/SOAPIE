<!-- Propósito: Componente visual del módulo "pacientes". -->

<template>
  <div class="flex flex-col gap-3 h-full min-h-0">
    <!-- Tabla de Pacientes Sin Cama (Subcomponente extraído) -->
    <PacientesSinCamaTable
      class="shrink-0"
      :pacientes-sin-cama="pacientesSinCama"
      :loading="loadingPacientesSinCama"
      :servicios="props.servicios"
      :servicio-seleccionado="props.servicioSeleccionado"
      @buscar-paciente="$emit('buscar-paciente', $event)"
      @assign-bed="$emit('assign-bed', $event)"
      @cambio-servicio="$emit('cambio-servicio', $event)"
    />

    <!-- Contenedor Lista de Pacientes con Cama -->
    <div class="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col flex-1 min-h-0">
      <!-- Header con Estadísticas (Subcomponente extraído) -->
      <BedCountersHeader
        class="shrink-0"
        title="Lista de Pacientes"
        :servicio="servicioNombreSeleccionado"
        :total="totalCamas"
        :ocupadas="camasOcupadas"
        :disponibles="camasDisponibles"
        @view-total="$emit('view-total')"
      />

      <div
        :class="[
          'grid grid-cols-1 flex-1 min-h-0',
          $slots['inside-list'] ? 'xl:grid-cols-[280px_minmax(0,1fr)]' : ''
        ]"
      >
        <!-- Historial de notas: fijo en escritorio (xl), acordeón desplegable con flecha en móvil/tablet -->
        <div
          v-if="$slots['inside-list']"
          class="border-b border-slate-200 bg-white xl:border-b-0 xl:border-r xl:border-slate-100 xl:h-full min-h-0 overflow-hidden flex flex-col"
        >
          <!-- Barra tipo menú desplegable (solo móvil/tablet) -->
          <button
            type="button"
            class="flex w-full items-center justify-between gap-2 bg-sky-700 px-4 py-2.5 text-left text-white transition-colors hover:bg-sky-600 xl:hidden"
            :aria-expanded="mobileHistoryOpen"
            @click="mobileHistoryOpen = !mobileHistoryOpen"
          >
            <span class="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
              <FileText class="h-4 w-4 text-sky-200" />
              <span>Historial de Notas</span>
            </span>
            <span class="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white">
              <span>{{ mobileHistoryOpen ? 'Ocultar' : 'Desplegar' }}</span>
              <ChevronDown
                class="h-4 w-4 transition-transform duration-200"
                :class="{ 'rotate-180': mobileHistoryOpen }"
              />
            </span>
          </button>

          <!-- Contenido desplegable en móvil/tablet, siempre visible en escritorio -->
          <div
            :class="[
              'min-h-0 flex-1 overflow-hidden transition-all duration-200',
              mobileHistoryOpen ? 'max-h-72 xl:max-h-none' : 'hidden xl:block'
            ]"
          >
            <slot name="inside-list" />
          </div>
        </div>
        <div class="min-w-0 self-stretch w-full flex flex-col h-full min-h-0">
            <!-- Vista móvil: tarjetas -->
            <div class="md:hidden space-y-2 overflow-y-auto p-2">
              <div
                v-for="(patient, index) in filteredPatients"
                :key="'m-' + (patient.id || index)"
                @click="onPatientClick(patient)"
                :class="[
                  'rounded-lg border p-3 cursor-pointer transition-all',
                  selectedId === patient.id ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white'
                ]"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <div :class="['flex h-8 w-8 items-center justify-center rounded-full text-white shrink-0', patient.numCuenta ? 'bg-red-500' : 'bg-green-500']">
                      <FileText class="h-4 w-4" />
                    </div>
                    <div>
                      <p class="text-sm font-bold text-slate-800 leading-tight">{{ patient.apellido }}</p>
                      <p class="text-xs text-slate-500">{{ patient.habitacion }} · {{ patient.numCuenta ? 'Ocupada' : 'Disponible' }}</p>
                    </div>
                  </div>
                  <span
                    :class="[
                      'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[9px] font-bold uppercase',
                      patient.estado === 'estable' ? 'bg-green-100 text-green-700' :
                      patient.estado === 'critico' ? 'bg-red-100 text-red-700' :
                      'bg-yellow-100 text-yellow-700'
                    ]"
                  >{{ patient.estado }}</span>
                </div>
                <div class="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>Historia: <span class="font-bold text-slate-700">{{ patient.historiaClinica }}</span></span>
                  <span>Cuenta: <span class="font-bold text-slate-700">{{ patient.numCuenta }}</span></span>
                </div>
                <div class="mt-2.5 flex items-center justify-end gap-2">
                  <template v-if="patient.numCuenta">
                    <BedActionMenu
                      :patient="patient"
                      @view-bed="$emit('view-bed', $event)"
                      @view-transfer="$emit('view-transfer', $event)"
                    />
                    <button type="button" class="flex items-center justify-center rounded-full bg-sky-600 p-2 text-white shadow-sm hover:bg-sky-700" title="Historial vitales" @click.stop="$emit('view-vitals-history', patient)">
                      <Book class="h-5 w-5" />
                    </button>
                    <button v-if="draftNoteForPatient(patient.id)" type="button" class="flex items-center justify-center rounded-full bg-orange-500 p-2 text-white shadow-sm hover:bg-orange-600" title="Modificar borrador" @click.stop="$emit('edit-draft', draftNoteForPatient(patient.id)!)">
                      <Pencil class="h-5 w-5" />
                    </button>
                    <button v-if="!draftNoteForPatient(patient.id)" type="button" class="flex items-center justify-center rounded-full bg-emerald-500 p-2 text-white shadow-sm hover:bg-emerald-600" title="Nueva nota" @click.stop="$emit('new-note', patient)">
                      <Plus class="h-5 w-5" />
                    </button>
                  </template>
                </div>
              </div>
              <div v-if="filteredPatients.length === 0" class="flex flex-col items-center justify-center py-12 text-slate-400">
                <p class="text-sm font-bold">No se encontraron pacientes</p>
              </div>
            </div>

            <!-- Table (desktop) -->
            <div class="hidden md:flex flex-col flex-1 min-h-0 overflow-x-auto">
              <div class="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              <table class="w-full min-w-[900px] table-fixed text-left border-collapse">
                <colgroup>
                  <col class="w-[20%]" />
                  <col class="w-[24%]" />
                  <col class="w-[13%]" />
                  <col class="w-[16%]" />
                  <col class="w-[27%]" />
                </colgroup>
                <thead class="sticky top-0 z-10">
                  <tr class="bg-sky-700 border-b border-sky-700">
                    <th class="bg-sky-700 px-3 py-2 text-left text-[10px] font-bold text-white uppercase tracking-wider">
                      <div class="flex items-center gap-1 cursor-pointer hover:text-white/90">
                        Cama / Cuenta <ChevronDown class="h-3 w-3" />
                      </div>
                    </th>
                    <th class="relative bg-sky-700 px-3 py-2 text-left text-[10px] font-bold text-white uppercase tracking-wider">
                      <div ref="sortMenuRef" class="relative inline-block">
                        <button
                          type="button"
                          class="flex items-center gap-1 cursor-pointer hover:text-white/90 focus:outline-none"
                          @click.stop="showSortMenu = !showSortMenu"
                        >
                          <User class="h-3.5 w-3.5" />
                          <span>Paciente</span>
                          <span
                            v-if="sortMode !== 'cama'"
                            class="rounded bg-white/20 px-1.5 py-0.5 text-[8.5px] font-extrabold tracking-normal"
                          >
                            {{ sortBadgeLabel }}
                          </span>
                          <ChevronDown class="h-3 w-3 transition-transform" :class="{ 'rotate-180': showSortMenu }" />
                        </button>

                        <div
                          v-if="showSortMenu"
                          class="absolute left-0 top-full z-30 mt-1.5 w-44 rounded-xl border border-slate-200 bg-white p-1 text-left normal-case shadow-xl ring-1 ring-black/5"
                        >
                          <button
                            v-for="opt in sortOptions"
                            :key="opt.id"
                            type="button"
                            class="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors"
                            :class="sortMode === opt.id ? 'bg-sky-50 text-sky-800' : 'text-slate-700 hover:bg-slate-50'"
                            @click.stop="selectSort(opt.id)"
                          >
                            <span>{{ opt.label }}</span>
                            <span v-if="sortMode === opt.id" class="text-[10px] font-black text-sky-600">✓</span>
                          </button>
                        </div>
                      </div>
                    </th>
                    <th class="bg-sky-700 px-3 py-2 text-center text-[10px] font-bold text-white uppercase tracking-wider whitespace-nowrap">
                      <div class="flex items-center justify-center gap-1">
                        <FileText class="h-3.5 w-3.5" />
                        <span>Historia</span>
                      </div>
                    </th>
                    <th class="bg-sky-700 px-3 py-2 text-center text-[10px] font-bold text-white uppercase tracking-wider whitespace-nowrap">
                      <div class="flex items-center justify-center gap-1">
                        <HeartPulse class="h-3.5 w-3.5" />
                        <span>Estado</span>
                      </div>
                    </th>
                    <th class="bg-sky-700 px-3 py-2 text-center text-[10px] font-bold text-white uppercase tracking-wider whitespace-nowrap">
                      <div class="flex items-center justify-center gap-1">
                        <Settings2 class="h-3.5 w-3.5" />
                        <span>Acciones</span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-50">
                  <tr
                    v-for="(patient, index) in filteredPatients"
                    :key="patient.id || `patient-${index}`"
                    :data-patient-id="patient.id || ''"
                    @click="onPatientClick(patient)"
                    :class="[
                      'group transition-all cursor-pointer border-l-4',
                      selectedId === patient.id
                        ? 'bg-sky-100 border-l-sky-600 ring-2 ring-inset ring-sky-400/60'
                        : 'border-transparent hover:bg-blue-50/30'
                    ]"
                  >
                    <td class="px-3 py-2.5">
                      <div class="flex items-center gap-3">
                        <div
                          :class="[
                            'flex h-7 w-7 items-center justify-center rounded-full shadow-sm',
                            patient.numCuenta ? 'bg-red-500 text-white' : 'bg-green-500 text-white'
                          ]"
                        >
                          <FileText class="h-4 w-4" />
                        </div>
                        <div class="flex flex-col">
                          <span class="text-sm font-bold" :class="patient.numCuenta ? 'text-red-600' : 'text-green-600'">{{ patient.habitacion }}</span>
                          <span v-if="patient.numCuenta" class="text-xs text-slate-400">{{ patient.numCuenta }}</span>
                          <span class="text-xs font-bold" :class="patient.numCuenta ? 'text-red-500' : 'text-green-500'">{{ patient.numCuenta ? 'Ocupada' : 'Disponible' }}</span>
                        </div>
                      </div>
                    </td>
                    <td class="px-3 py-2.5">
                      <div class="flex flex-col">
                        <span class="text-sm font-bold text-slate-800 tracking-tight break-words">{{ patient.apellido }}</span>
                      </div>
                    </td>
                    <td class="px-3 py-2.5 text-center">
                      <span class="text-sm font-bold text-slate-800 break-words">{{ patient.historiaClinica }}</span>
                    </td>
                    <td class="px-3 py-2.5 text-center">
                      <span
                        :class="[
                          'inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-yellow-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-tight',
                          patient.estado === 'estable' ? 'bg-green-100 text-green-700 border border-green-200' :
                          patient.estado === 'critico' ? 'bg-red-100 text-red-700 border border-red-200' :
                          'bg-yellow-100 text-yellow-700 border border-yellow-200'
                        ]"
                      >
                        <div class="h-1.5 w-1.5 rounded-full" :class="patient.estado === 'estable' ? 'bg-green-500' : patient.estado === 'critico' ? 'bg-red-500' : 'bg-yellow-500'"></div>
                        {{ patient.estado }}
                      </span>
                    </td>
                    <td class="px-3 py-2.5 text-center">
                      <div class="flex items-center justify-center gap-2">
                        <template v-if="patient.numCuenta">
                          <!-- Menú de Cama extraído -->
                          <BedActionMenu
                            :patient="patient"
                            @view-bed="$emit('view-bed', $event)"
                            @view-transfer="$emit('view-transfer', $event)"
                          />
                          <button
                            type="button"
                            class="flex items-center justify-center rounded-full bg-sky-600 p-2 text-white shadow-sm transition-all hover:bg-sky-700"
                            title="Historial de signos vitales de esta atención"
                            @click.stop="$emit('view-vitals-history', patient)"
                          >
                            <Book class="h-5 w-5" />
                          </button>
                          <button
                            v-if="draftNoteForPatient(patient.id)"
                            @click.stop="$emit('edit-draft', draftNoteForPatient(patient.id)!)"
                            class="flex items-center justify-center rounded-full bg-orange-500 p-2 text-white hover:bg-orange-600 focus:ring-2 focus:ring-orange-400/50 transition-all shadow-sm shadow-orange-200/50"
                            title="Modificar nota borrador"
                          >
                            <Pencil class="h-5 w-5" />
                          </button>
                          <button
                            v-if="!draftNoteForPatient(patient.id)"
                            @click.stop="$emit('new-note', patient)"
                            class="flex items-center justify-center rounded-full bg-emerald-500 p-2 text-white hover:bg-emerald-600 focus:ring-2 focus:ring-emerald-500/50 transition-all shadow-sm shadow-emerald-200/50"
                            title="Nueva Nota"
                          >
                            <Plus class="h-5 w-5" />
                          </button>
                        </template>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div v-if="filteredPatients.length === 0" class="flex flex-col items-center justify-center py-20 bg-slate-50/20">
            <div class="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-4">
              <Users class="h-8 w-8" />
            </div>
            <h3 class="text-sm font-bold text-slate-600">No se encontraron pacientes</h3>
            <p class="text-xs text-slate-400 mt-1">Pruebe con otros términos de búsqueda.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import {
  ChevronDown, FileText, Users, Plus, Pencil,
  User, Settings2, HeartPulse, Book
} from 'lucide-vue-next'
import type { Patient, NotaEnfermeria } from '@/types'
import { pacientesService, type PacienteBusqueda, type PacienteSinCama, type Servicio } from '@/services/api'
import PacientesSinCamaTable from '@/modules/pacientes/components/PacientesSinCamaTable.vue'
import BedCountersHeader from '@/modules/pacientes/components/BedCountersHeader.vue'
import BedActionMenu from '@/modules/pacientes/components/BedActionMenu.vue'

const props = defineProps<{
  pacientes: Patient[]
  selectedId?: string
  notas?: NotaEnfermeria[]
  servicios?: Servicio[]
  servicioSeleccionado?: string
  refreshPacientesSinCamaToken?: number
}>()

const emit = defineEmits<{
  select: [patient: Patient]
  'new-note': [patient: Patient]
  'edit-draft': [nota: NotaEnfermeria]
  'cambio-servicio': [servicioId: string]
  'view-bed': [patient: Patient]
  'view-transfer': [patient: Patient]
  'view-vitals-history': [patient: Patient]
  'assign-bed': [paciente: PacienteSinCama]
  'buscar-paciente': [paciente: PacienteBusqueda]
  'view-total': []
}>()

const pacientesSinCama = ref<PacienteSinCama[]>([])
const loadingPacientesSinCama = ref(false)
const mobileHistoryOpen = ref(false)

function onPatientClick(patient: Patient) {
  emit('select', patient)
  mobileHistoryOpen.value = true
}

watch(
  () => [props.selectedId, props.pacientes.length],
  () => {
    if (!props.selectedId) return
    nextTick(() => {
      const row = document.querySelector(`tr[data-patient-id="${CSS.escape(props.selectedId!)}"]`)
      row?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  },
)

const servicioNombreSeleccionado = computed(() => {
  if (!props.servicioSeleccionado) return ''
  const servicio = props.servicios?.find(s => String(s.IdServicio) === String(props.servicioSeleccionado))
  return servicio?.Nombre || ''
})

async function cargarPacientesSinCama() {
  // Sin servicio seleccionado no se consulta todavía.
  if (!props.servicioSeleccionado) {
    pacientesSinCama.value = []
    loadingPacientesSinCama.value = false
    return
  }

  // Servicio concreto cuyo nombre aún no está resuelto (esperando la lista de
  // servicios): se reintentará cuando llegue la lista.
  if (!servicioNombreSeleccionado.value) {
    loadingPacientesSinCama.value = false
    return
  }

  loadingPacientesSinCama.value = true
  try {
    const data = await pacientesService.getPacientesSinCama(servicioNombreSeleccionado.value)
    pacientesSinCama.value = Array.isArray(data) ? data : []
  } catch (error) {
    console.error('Error cargando pacientes sin cama:', error)
    pacientesSinCama.value = []
  } finally {
    loadingPacientesSinCama.value = false
  }
}

watch(
  () => [props.servicioSeleccionado, props.servicios?.length, props.refreshPacientesSinCamaToken],
  () => {
    cargarPacientesSinCama()
  },
  { immediate: true }
)

type SortMode = 'cama' | 'recientes' | 'az' | 'za'
const sortMode = ref<SortMode>('cama')
const showSortMenu = ref(false)
const sortMenuRef = ref<HTMLElement | null>(null)

const sortOptions: { id: SortMode; label: string }[] = [
  { id: 'cama', label: 'Por cama (defecto)' },
  { id: 'recientes', label: 'Recién asignados' },
  { id: 'az', label: 'Alfabético (A → Z)' },
  { id: 'za', label: 'Alfabético (Z → A)' },
]

const sortBadgeLabel = computed(() => {
  if (sortMode.value === 'recientes') return 'Recientes'
  if (sortMode.value === 'az') return 'A-Z'
  if (sortMode.value === 'za') return 'Z-A'
  return ''
})

function selectSort(mode: SortMode) {
  sortMode.value = mode
  showSortMenu.value = false
}

function handleSortClickOutside(event: MouseEvent) {
  if (!showSortMenu.value) return
  if (sortMenuRef.value && !sortMenuRef.value.contains(event.target as Node)) {
    showSortMenu.value = false
  }
}

onMounted(() => {
  window.addEventListener('mousedown', handleSortClickOutside)
})

onBeforeUnmount(() => {
  window.removeEventListener('mousedown', handleSortClickOutside)
})

const filteredPatients = computed(() => {
  const list = props.pacientes.filter(p => p.numCuenta)
  if (sortMode.value === 'recientes') {
    return [...list].sort((a, b) => {
      const tsDiff = (b.fechaAsignacionTs || 0) - (a.fechaAsignacionTs || 0)
      if (tsDiff !== 0) return tsDiff
      const estDiff = (b.idEstancia || 0) - (a.idEstancia || 0)
      if (estDiff !== 0) return estDiff
      return (Number(b.numCuenta) || 0) - (Number(a.numCuenta) || 0)
    })
  }
  if (sortMode.value === 'az') {
    return [...list].sort((a, b) => (a.apellido || '').localeCompare(b.apellido || '', 'es'))
  }
  if (sortMode.value === 'za') {
    return [...list].sort((a, b) => (b.apellido || '').localeCompare(a.apellido || '', 'es'))
  }
  return list
})

const totalCamas = computed(() => props.pacientes.length)
const camasOcupadas = computed(() => props.pacientes.filter(p => p.numCuenta).length)
const camasDisponibles = computed(() => totalCamas.value - camasOcupadas.value)

function draftNoteForPatient(patientId: string): NotaEnfermeria | null {
  if (!props.notas || !patientId) return null
  return props.notas.find(n => String(n.pacienteId) === String(patientId) && (n.isFirmada === false || n.isFirmada === undefined || n.isFirmada === null)) ?? null
}
</script>
