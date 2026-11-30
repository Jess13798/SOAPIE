<!-- Propósito: Cuadrícula moderna de los 10 Signos Vitales (obligatorios en blanco, opcionales en gris) con semáforo clínico. -->

<template>
  <section class="triaje-row py-1">
    <!-- Encabezado compacto -->
    <div class="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
      <h4 class="text-[11px] font-bold uppercase tracking-wider text-sky-900">
        Signos vitales
      </h4>
      <div class="flex items-center gap-3 text-[10px] font-semibold text-slate-500">
        <span class="inline-flex items-center gap-1">
          <span class="h-2.5 w-2.5 rounded-xs border border-sky-300 bg-white"></span>
          Obligatorio
        </span>
        <span class="inline-flex items-center gap-1">
          <span class="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-slate-200"></span>
          Opcional
        </span>
      </div>
    </div>

    <!-- Todos los signos vitales visibles siempre (1 fila en XL, 5 por fila en sm/md/lg, 2 en móvil) -->
    <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-5 xl:grid-cols-10">
      <div
        v-for="key in TODAS_LAS_CLAVES"
        :key="key"
        :class="[
          'input-vitals flex flex-col justify-between rounded-lg border px-2 py-1.5 shadow-2xs transition-all focus-within:ring-2',
          estadoCardClass(key)
        ]"
        :title="esObligatorio(key) ? 'Obligatorio en este servicio' : 'Opcional en este servicio'"
      >
        <div class="flex items-center justify-between gap-1">
          <label
            :for="`vital-${key}`"
            :class="[
              'truncate text-[9px] font-bold uppercase tracking-wide',
              esObligatorio(key) ? 'text-sky-800' : 'text-slate-400'
            ]"
          >
            {{ etiquetasVitals[key] }}
          </label>
          <span
            :class="[
              'shrink-0 text-[9px] font-semibold',
              esObligatorio(key) ? 'text-sky-600/70' : 'text-slate-400'
            ]"
          >
            {{ getVitalUnit(key) }}
          </span>
        </div>

        <div class="mt-0.5 flex items-baseline gap-0.5">
          <template v-if="key === 'presionArterial'">
            <input
              :id="`vital-${key}`"
              type="text"
              inputmode="numeric"
              v-model="sis"
              placeholder="120"
              :disabled="readOnly"
              class="w-full min-w-0 border-none bg-transparent p-0 text-center text-sm font-extrabold text-slate-800 placeholder:font-normal placeholder:text-slate-300 focus:outline-none focus:ring-0 disabled:text-slate-800 disabled:opacity-100"
              @input="onSisInput"
              @keydown="onSisKeydown"
            />
            <span class="text-sm font-bold text-slate-300">/</span>
            <input
              ref="diaInputRef"
              type="text"
              inputmode="numeric"
              v-model="dia"
              placeholder="80"
              :disabled="readOnly"
              class="w-full min-w-0 border-none bg-transparent p-0 text-center text-sm font-extrabold text-slate-800 placeholder:font-normal placeholder:text-slate-300 focus:outline-none focus:ring-0 disabled:text-slate-800 disabled:opacity-100"
              @input="dia = String(dia).replace(/[^0-9]/g, '').slice(0, 3)"
            />
          </template>
          <template v-else>
            <input
              :id="`vital-${key}`"
              type="text"
              :inputmode="esEntero(key) ? 'numeric' : 'decimal'"
              v-model="(form as any)[key]"
              :placeholder="placeholderVitals[key]"
              :disabled="readOnly"
              class="w-full min-w-0 border-none bg-transparent p-0 text-center text-sm font-extrabold text-slate-800 placeholder:font-normal placeholder:text-slate-300 focus:outline-none focus:ring-0 disabled:text-slate-800 disabled:opacity-100"
              @input="limpiarValor(key)"
            />
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { NotaFormState } from '../notaForm'
import { CAMPOS_OBLIGATORIOS_POR_DEFECTO, claveConfiguracionVital } from '../vitalesConfig'

const props = withDefaults(defineProps<{
  form: NotaFormState
  readOnly?: boolean
  // Signos vitales obligatorios del servicio actual (configuración compartida).
  camposObligatorios?: string[]
  // Rangos válidos [min, max] del servicio actual (ej. Pediatría).
  rangosVitales?: Record<string, { min?: number; max?: number; sisMin?: number; sisMax?: number; diaMin?: number; diaMax?: number; unidad?: string }>
}>(), {
  camposObligatorios: () => [...CAMPOS_OBLIGATORIOS_POR_DEFECTO],
  rangosVitales: () => ({}),
})

const diaInputRef = ref<HTMLInputElement[] | HTMLInputElement | null>(null)

const TODAS_LAS_CLAVES = [
  'peso',
  'talla',
  'pCefalico',
  'pAbdominal',
  'hemoglucotest',
  'presionArterial',
  'frecuenciaCardiaca',
  'frecuenciaRespiratoria',
  'temp',
  'spo2',
] as const

function esObligatorio(key: string) {
  return props.camposObligatorios.includes(claveConfiguracionVital(key))
}

function esEntero(key: string) {
  return ['frecuenciaCardiaca', 'frecuenciaRespiratoria', 'spo2'].includes(key)
}

// Filtra caracteres no numéricos al escribir en cada signo vital
function limpiarValor(key: string) {
  const regex = esEntero(key) ? /[^0-9]/g : /[^0-9.]/g
  ;(props.form as any)[key] = String((props.form as any)[key] || '').replace(regex, '')
}

// Presión arterial dividida en SIS / DIA con salto automático a DIA
const sis = computed({
  get: () => props.form.presionArterial.split('/')[0] || '',
  set: (val) => {
    const diaVal = props.form.presionArterial.split('/')[1] || ''
    if (!val && !diaVal) props.form.presionArterial = ''
    else props.form.presionArterial = `${val}/${diaVal}`
  },
})

const dia = computed({
  get: () => props.form.presionArterial.split('/')[1] || '',
  set: (val) => {
    const sisVal = props.form.presionArterial.split('/')[0] || ''
    if (!sisVal && !val) props.form.presionArterial = ''
    else props.form.presionArterial = `${sisVal}/${val}`
  },
})

function enfocarDia() {
  const el = Array.isArray(diaInputRef.value) ? diaInputRef.value[0] : diaInputRef.value
  el?.focus()
}

function onSisInput() {
  const clean = String(sis.value).replace(/[^0-9]/g, '').slice(0, 3)
  sis.value = clean
  if (clean.length === 3) {
    enfocarDia()
  }
}

function onSisKeydown(event: KeyboardEvent) {
  if (event.key === '/') {
    event.preventDefault()
    enfocarDia()
  }
}

// Semáforo visual basado en los rangos reales del servicio (límites inclusive: [min, max])
function estadoVital(key: string): 'normal' | 'warning' | 'alert' {
  const claveConfig = claveConfiguracionVital(key)
  const rango = props.rangosVitales?.[claveConfig]

  if (key === 'presionArterial') {
    const s = Number(sis.value)
    const d = Number(dia.value)
    if (!s && !d) return 'normal'
    if (s && d && d > s) return 'alert'

    const tieneRangoClinicoPa = Boolean(rango && ((rango.sisMin ?? 0) > 0 || (rango.sisMax ?? 999) < 900))
    if (tieneRangoClinicoPa && rango) {
      if (s && ((rango.sisMin !== undefined && s < rango.sisMin) || (rango.sisMax !== undefined && s > rango.sisMax))) return 'alert'
      if (d && ((rango.diaMin !== undefined && d < rango.diaMin) || (rango.diaMax !== undefined && d > rango.diaMax))) return 'alert'
      return 'normal'
    }

    if ((s && (s < 85 || s > 180)) || (d && (d < 50 || d > 110))) return 'alert'
    if ((s && (s < 90 || s > 140)) || (d && (d < 60 || d > 90))) return 'warning'
    return 'normal'
  }

  const raw = String((props.form as any)[key] ?? '').trim()
  if (!raw) return 'normal'
  const val = Number(raw)
  if (Number.isNaN(val)) return 'normal'

  // 1. Verificar siempre el rango oficial del servicio (límites inclusive: min <= val <= max)
  if (rango) {
    if (rango.min !== undefined && val < rango.min) return 'alert'
    if (rango.max !== undefined && val > rango.max) return 'alert'
    const esRangoClinicoReal = (rango.min ?? 0) > 0 || (rango.max !== undefined && rango.max < 900 && key !== 'temp' && key !== 'spo2')
    if (esRangoClinicoReal) return 'normal'
  }

  // 2. Para servicios sin rango clínico específico (que heredan porDefecto 0..999+), aplicar semáforo clínico estándar
  if (key === 'temp') {
    if (val < 35.5 || val > 38.5) return 'alert'
    if (val < 36.0 || val > 37.5) return 'warning'
  } else if (key === 'spo2') {
    if (val < 90 || val > 100) return 'alert'
    if (val < 95) return 'warning'
  } else if (key === 'frecuenciaCardiaca') {
    if (val < 50 || val > 120) return 'alert'
    if (val < 60 || val > 100) return 'warning'
  } else if (key === 'frecuenciaRespiratoria') {
    if (val < 10 || val > 28) return 'alert'
    if (val < 12 || val > 20) return 'warning'
  }
  return 'normal'
}

// Estiliza cada tarjeta: rojo/ámbar si está fuera de rango, blanco si es obligatorio, gris si es opcional
function estadoCardClass(key: string) {
  const estado = estadoVital(key)
  if (estado === 'alert') {
    return 'border-red-400 bg-red-50/70 focus-within:border-red-500 focus-within:ring-red-500/20'
  }
  if (estado === 'warning') {
    return 'border-amber-300 bg-amber-50/60 focus-within:border-amber-400 focus-within:ring-amber-500/15'
  }
  if (!esObligatorio(key)) {
    return 'border-slate-200 bg-slate-100/90 hover:border-slate-300 focus-within:border-sky-400 focus-within:bg-white focus-within:ring-sky-500/15'
  }
  return 'border-sky-200/90 bg-white hover:border-sky-300 focus-within:border-sky-500 focus-within:ring-sky-500/15'
}

const etiquetasVitals: Record<string, string> = {
  peso: 'Peso',
  talla: 'Talla',
  pCefalico: 'P. Cefálico',
  pAbdominal: 'P. Abdominal',
  hemoglucotest: 'Hemoglucotest',
  presionArterial: 'Presión Art.',
  frecuenciaCardiaca: 'Frec. Card.',
  frecuenciaRespiratoria: 'Frec. Resp.',
  temp: 'Temperatura',
  spo2: 'Sat. Oxígeno',
}

const placeholderVitals: Record<string, string> = {
  peso: '—',
  talla: '—',
  pCefalico: '—',
  pAbdominal: '—',
  hemoglucotest: '—',
  presionArterial: '120/80',
  frecuenciaCardiaca: '—',
  frecuenciaRespiratoria: '—',
  temp: '36.6',
  spo2: '—',
}

function getVitalUnit(key: string) {
  const units: Record<string, string> = {
    peso: 'kg',
    talla: 'cm',
    pCefalico: 'cm',
    pAbdominal: 'cm',
    hemoglucotest: 'mg/dL',
    presionArterial: 'mmHg',
    frecuenciaCardiaca: 'lpm',
    frecuenciaRespiratoria: 'rpm',
    temp: '°C',
    spo2: '%',
  }
  return units[key] || ''
}
</script>
