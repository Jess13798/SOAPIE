<!-- Propósito: Componente visual del módulo "pacientes". -->

<template>
  <div class="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden w-full">
    <!-- Header bar -->
    <div class="flex flex-col gap-2 bg-sky-800 px-4 py-2.5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div class="flex items-center gap-3">
        <h4 class="text-[13px] font-bold uppercase tracking-wide">Pacientes Sin Cama</h4>
      </div>
      <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
        <!-- Selector/Buscador de Servicio -->
        <div class="w-full sm:w-72 xl:w-80">
          <ServiceCombobox
            :servicios="props.servicios"
            :model-value="props.servicioSeleccionado || ''"
            placeholder="Buscar servicio..."
            @update:model-value="$emit('cambio-servicio', $event)"
          />
        </div>

        <!-- Buscador global de Paciente (nombre, DNI, cuenta o historia) -->
        <div class="w-full sm:w-72 xl:w-80">
          <PatientSearchCombobox
            placeholder="Buscar paciente (nombre, DNI o cuenta)..."
            @select="$emit('buscar-paciente', $event)"
          />
        </div>
      </div>
    </div>

    <!-- Vista móvil/tablet: tablita compacta de 3 columnas (N° Cuenta, Paciente y Acciones) sin scroll horizontal -->
    <div class="md:hidden max-h-[175px] overflow-y-auto custom-scrollbar">
      <table class="w-full table-fixed text-left border-collapse">
        <colgroup>
          <col class="w-[24%]" />
          <col class="w-[46%]" />
          <col class="w-[30%]" />
        </colgroup>
        <thead class="sticky top-0 z-10">
          <tr class="bg-sky-700 text-white">
            <th class="px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">N° Cuenta</th>
            <th class="px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">Paciente</th>
            <th class="px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider text-center whitespace-nowrap">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-if="loading">
            <td colspan="3" class="px-3 py-5 text-center text-xs text-slate-500">
              Cargando pacientes sin cama...
            </td>
          </tr>
          <tr v-else-if="pacientesSinCama.length === 0">
            <td colspan="3" class="px-3 py-5 text-center text-xs text-slate-500">
              No hay pacientes sin cama.
            </td>
          </tr>
          <tr
            v-for="pacienteSinCama in pacientesSinCama"
            :key="'m-' + (pacienteSinCama.IdCuentaAtencion || '')"
            class="bg-white transition-colors hover:bg-sky-50/40"
          >
            <td class="px-2.5 py-2 text-[11px] font-bold text-slate-800 whitespace-nowrap align-middle tabular-nums">
              {{ pacienteSinCama.IdCuentaAtencion || '-' }}
            </td>
            <td class="px-2.5 py-2 text-[11px] font-bold text-slate-800 break-words align-middle leading-tight">
              {{ pacienteSinCama.PACIENTE || '-' }}
            </td>
            <td class="px-2 py-2 text-center align-middle">
              <button
                type="button"
                @click="pacienteDetalleMovil = pacienteSinCama"
                class="rounded-md bg-sky-600 px-2 py-1.5 text-[10px] font-bold leading-none text-white whitespace-nowrap shadow-xs hover:bg-sky-700 transition-colors"
              >
                Asignar Cama
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal detalle previo en móvil/tablet antes de abrir selección de cama -->
    <Teleport to="body">
      <div
        v-if="pacienteDetalleMovil"
        class="fixed inset-0 z-[120] flex items-center justify-center p-4 md:hidden"
      >
        <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" @click="pacienteDetalleMovil = null"></div>
        <div class="relative z-10 w-full max-w-sm overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-2xl">
          <div class="flex items-center justify-between bg-gradient-to-r from-sky-900 to-sky-800 px-4 py-3 text-white">
            <h4 class="text-sm font-bold tracking-tight">Detalle de Paciente Sin Cama</h4>
            <button
              type="button"
              class="rounded-lg p-1 text-sky-100 hover:bg-white/15 hover:text-white"
              @click="pacienteDetalleMovil = null"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>

          <div class="space-y-2.5 bg-sky-50/70 p-4 text-xs">
            <div class="rounded-xl border border-sky-200/80 bg-white p-3 space-y-2 shadow-2xs">
              <div>
                <span class="block text-[10px] font-bold uppercase text-sky-700">Paciente</span>
                <span class="text-sm font-bold text-slate-800">{{ pacienteDetalleMovil.PACIENTE || '-' }}</span>
              </div>
              <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                <div>
                  <span class="block text-[10px] font-bold uppercase text-slate-400">N° Cuenta</span>
                  <span class="font-bold text-slate-800 tabular-nums">{{ pacienteDetalleMovil.IdCuentaAtencion || '-' }}</span>
                </div>
                <div>
                  <span class="block text-[10px] font-bold uppercase text-slate-400">Servicio</span>
                  <span class="font-bold text-slate-800">{{ pacienteDetalleMovil.SERVICIOFINAL || '-' }}</span>
                </div>
                <div>
                  <span class="block text-[10px] font-bold uppercase text-slate-400">Fecha envío</span>
                  <span class="font-bold text-slate-800">{{ formatFecha(pacienteDetalleMovil.FECHA_ENVIO) }}</span>
                </div>
                <div>
                  <span class="block text-[10px] font-bold uppercase text-slate-400">Hora envío</span>
                  <span class="font-bold text-slate-800">{{ pacienteDetalleMovil.HORA_ENVIO || '-' }}</span>
                </div>
              </div>
              <div class="pt-1 border-t border-slate-100">
                <span class="block text-[10px] font-bold uppercase text-slate-400">Tiempo de espera</span>
                <span class="font-bold text-slate-800">{{ pacienteDetalleMovil.INTERVALO_TIEMPO || '-' }}</span>
              </div>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 border-t border-sky-100 bg-white px-4 py-3">
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              @click="pacienteDetalleMovil = null"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-700"
              @click="confirmarAsignarDesdeMovil"
            >
              Asignar Cama
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Tabla (escritorio) -->
    <div class="hidden md:block overflow-x-auto max-h-[140px] overflow-y-auto custom-scrollbar">
      <table class="w-full min-w-[920px] table-fixed text-left border-collapse">
        <colgroup>
          <col class="w-[12%]" />
          <col class="w-[21%]" />
          <col class="w-[12%]" />
          <col class="w-[8%]" />
          <col class="w-[12%]" />
          <col class="w-[20%]" />
          <col class="w-[15%]" />
        </colgroup>
        <thead class="sticky top-0 z-10">
          <tr class="bg-sky-700 text-white">
            <th class="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
              <span>N° Cuenta</span>
            </th>
            <th class="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
              <div class="flex items-center gap-1">
                <User class="h-3.5 w-3.5" />
                <span>Paciente</span>
              </div>
            </th>
            <th class="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
              <div class="flex items-center gap-1">
                <CalendarDays class="h-3.5 w-3.5" />
                <span>Fecha</span>
              </div>
            </th>
            <th class="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
              <div class="flex items-center gap-1">
                <Clock3 class="h-3.5 w-3.5" />
                <span>Hora</span>
              </div>
            </th>
            <th class="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
              <div class="flex items-center gap-1">
                <Timer class="h-3.5 w-3.5" />
                <span>Tiempo</span>
              </div>
            </th>
            <th class="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
              <div class="flex items-center gap-1">
                <BriefcaseMedical class="h-3.5 w-3.5" />
                <span>Servicio</span>
              </div>
            </th>
            <th class="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-center whitespace-nowrap">
              <div class="flex items-center justify-center gap-1">
                <Settings2 class="h-3.5 w-3.5" />
                <span>Acciones</span>
              </div>
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-if="loading">
            <td colspan="7" class="px-4 py-6 text-center text-sm text-slate-500">
              Cargando pacientes sin cama...
            </td>
          </tr>
          <tr v-else-if="pacientesSinCama.length === 0">
            <td colspan="7" class="px-4 py-6 text-center text-sm text-slate-500">
              No hay pacientes sin cama.
            </td>
          </tr>
          <tr
            v-for="pacienteSinCama in pacientesSinCama"
            :key="pacienteSinCama.IdCuentaAtencion || ''"
            class="transition-colors hover:bg-blue-50/30"
          >
            <td class="px-4 py-2 text-xs font-bold text-slate-800 whitespace-nowrap align-top">
              {{ pacienteSinCama.IdCuentaAtencion || '-' }}
            </td>
            <td class="px-4 py-2 text-xs font-bold text-slate-800 break-words align-top">
              {{ pacienteSinCama.PACIENTE || '-' }}
            </td>
            <td class="px-4 py-2 text-xs font-bold text-slate-800 whitespace-nowrap align-top">
              {{ formatFecha(pacienteSinCama.FECHA_ENVIO) }}
            </td>
            <td class="px-4 py-2 text-xs font-bold text-slate-800 whitespace-nowrap align-top">
              {{ pacienteSinCama.HORA_ENVIO || '-' }}
            </td>
            <td class="px-4 py-2 text-xs font-bold text-slate-800 break-words align-top">
              {{ pacienteSinCama.INTERVALO_TIEMPO || '-' }}
            </td>
            <td class="px-4 py-2 text-xs font-bold text-slate-800 break-words align-top">
              {{ pacienteSinCama.SERVICIOFINAL || '-' }}
            </td>
            <td class="px-4 py-2 text-center align-middle">
              <button
                @click="$emit('assign-bed', pacienteSinCama)"
                class="rounded-md bg-sky-600 px-3 py-1.5 text-[11px] font-bold leading-none text-white whitespace-nowrap shadow-sm hover:bg-sky-700 transition-colors"
              >
                Asignar Cama
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import {
  User, CalendarDays, Clock3, Timer, BriefcaseMedical, Settings2
} from 'lucide-vue-next'
import type { PacienteBusqueda, PacienteSinCama, Servicio } from '@/services/api'
import ServiceCombobox from '@/modules/pacientes/components/ServiceCombobox.vue'
import PatientSearchCombobox from '@/modules/pacientes/components/PatientSearchCombobox.vue'

const props = defineProps<{
  pacientesSinCama: PacienteSinCama[]
  loading: boolean
  servicios?: Servicio[]
  servicioSeleccionado?: string
}>()

const emit = defineEmits<{
  'assign-bed': [paciente: PacienteSinCama]
  'cambio-servicio': [servicioId: string]
  'buscar-paciente': [paciente: PacienteBusqueda]
}>()

const pacienteDetalleMovil = ref<PacienteSinCama | null>(null)

function confirmarAsignarDesdeMovil() {
  if (!pacienteDetalleMovil.value) return
  const paciente = pacienteDetalleMovil.value
  pacienteDetalleMovil.value = null
  emit('assign-bed', paciente)
}

function formatFecha(fecha?: string | null) {
  if (!fecha) return '-'

  const clean = String(fecha).trim()

  // Fechas sin hora (YYYY-MM-DD) se leen tal cual para no desfasar por zona horaria
  const dateOnly = clean.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (dateOnly) return `${dateOnly[3]}-${dateOnly[2]}-${dateOnly[1]}`

  const date = new Date(clean)
  if (Number.isNaN(date.getTime())) return '-'

  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}-${month}-${year}`
}
</script>
