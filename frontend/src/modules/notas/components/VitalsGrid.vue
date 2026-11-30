<!-- Propósito: Cuadrícula moderna de Signos Vitales con separación de principales/secundarios y alerta visual. -->

<template>
  <section class="triaje-row py-1">
    <!-- Encabezado compacto -->
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2 px-0.5">
      <h4 class="text-xs font-bold uppercase tracking-wider text-sky-900">
        Signos vitales
      </h4>

      <button
        v-if="camposSecundarios.length > 0"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-700 shadow-2xs transition-colors hover:border-sky-300 hover:bg-sky-100/70"
        @click="mostrarSecundarios = !mostrarSecundarios"
      >
        <span>{{ mostrarSecundarios ? 'Ocultar medidas adicionales' : '+ Medidas y Hemoglucotest' }}</span>
        <span
          v-if="!mostrarSecundarios && secundariosConValor > 0"
          class="rounded-full bg-sky-100 px-1.5 py-0.2 text-[10px] font-bold text-sky-800"
        >
          {{ secundariosConValor }}
        </span>
      </button>
    </div>

    <!-- Vitales principales (siempre visibles) -->
    <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      <div
        v-for="key in camposPrincipales"
        :key="key"
        :class="[
          'input-vitals flex flex-col justify-between rounded-xl border px-3 py-2 shadow-2xs transition-all focus-within:ring-2',
          estadoCardClass(key)
        ]"
        :title="esObligatorio(key) ? 'Obligatorio en este servicio' : 'Opcional en este servicio'"
      >
        <div class="flex items-center justify-between gap-1">
          <label
            :for="`vital-${key}`"
            class="truncate text-[10px] font-bold uppercase tracking-wide text-sky-800"
          >
            {{ etiquetasVitals[key] }}
          </label>
          <span class="shrink-0 text-[10px] font-semibold text-sky-600/70">
            {{ getVitalUnit(key) }}
          </span>
        </div>

        <div class="mt-1 flex items-baseline gap-1">
          <template v-if="key === 'presionArterial'">
            <input
              :id="`vital-${key}`"
              type="text"
              inputmode="numeric"
              v-model="sis"
              placeholder="120"
              :disabled="readOnly"
              class="w-full min-w-0 border-none bg-transparent p-0 text-center text-base font-extrabold text-slate-800 placeholder:font-normal placeholder:text-slate-300 focus:outline-none focus:ring-0 disabled:text-slate-800 disabled:opacity-100"
              @input="onSisInput"
              @keydown="onSisKeydown"
            />
            <span class="text-base font-bold text-slate-300">/</span>
            <input
              ref="diaInputRef"
              type="text"
              inputmode="numeric"
              v-model="dia"
              placeholder="80"
              :disabled="readOnly"
              class="w-full min-w-0 border-none bg-transparent p-0 text-center text-base font-extrabold text-slate-800 placeholder:font-normal placeholder:text-slate-300 focus:outline-none focus:ring-0 disabled:text-slate-800 disabled:opacity-100"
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
              class="w-full min-w-0 border-none bg-transparent p-0 text-base font-extrabold text-slate-800 placeholder:font-normal placeholder:text-slate-300 focus:outline-none focus:ring-0 disabled:text-slate-800 disabled:opacity-100"
              @input="limpiarValor(key)"
            />
          </template>
        </div>
      </div>
    </div>

    <!-- Medidas adicionales / Hemoglucotest (desplegable) -->
    <div
      v-if="mostrarSecundarios && camposSecundarios.length > 0"
      class="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
    >
      <div
        v-for="key in camposSecundarios"
        :key="key"
        class="input-vitals flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 shadow-2xs transition-all focus-within:border-sky-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-500/15"
        title="Opcional en este servicio"
      >
        <div class="flex items-center justify-between gap-1">
          <label
            :for="`vital-${key}`"
            class="truncate text-[10px] font-bold uppercase tracking-wide text-slate-500"
          >
            {{ etiquetasVitals[key] }}
          </label>
          <span class="shrink-0 text-[10px] font-semibold text-slate-400">
            {{ getVitalUnit(key) }}
          </span>
        </div>

        <div class="mt-1 flex items-baseline gap-1">
          <input
            :id="`vital-${key}`"
            type="text"
            :inputmode="esEntero(key) ? 'numeric' : 'decimal'"
            v-model="(form as any)[key]"
            :placeholder="placeholderVitals[key]"
            :disabled="readOnly"
            class="w-full min-w-0 border-none bg-transparent p-0 text-base font-extrabold text-slate-800 placeholder:font-normal placeholder:text-slate-300 focus:outline-none focus:ring-0 disabled:text-slate-800 disabled:opacity-100"
            @input="limpiarValor(key)"
          />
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
}>(), {
  camposObligatorios: () => [...CAMPOS_OBLIGATORIOS_POR_DEFECTO],
})

const mostrarSecundarios = ref(false)
const diaInputRef = ref<HTMLInputElement[] | HTMLInputElement | null>(null)

const CLAVES_PRINCIPALES = [
  'presionArterial',
  'frecuenciaCardiaca',
  'frecuenciaRespiratoria',
  'temp',
  'spo2',
] as const

const CLAVES_SECUNDARIAS = [
  'peso',
  'talla',
  'pCefalico',
  'pAbdominal',
  'hemoglucotest',
] as const

function esObligatorio(key: string) {
  return props.camposObligatorios.includes(claveConfiguracionVital(key))
}

function esEntero(key: string) {
  return ['frecuenciaCardiaca', 'frecuenciaRespiratoria', 'spo2'].includes(key)
}

function tieneValor(key: string) {
  return String((props.form as any)[key] ?? '').trim().length > 0
}

// Incluye los 5 vitales clave más cualquier medida obligatoria del servicio (o con valor en modo lectura)
const camposPrincipales = computed(() => {
  const extras = CLAVES_SECUNDARIAS.filter(
    (key) => esObligatorio(key) || (props.readOnly && tieneValor(key)),
  )
  return [...CLAVES_PRINCIPALES, ...extras]
})

// Medidas antropométricas y hemoglucotest que quedan plegadas cuando son opcionales
const camposSecundarios = computed(() =>
  CLAVES_SECUNDARIAS.filter((key) => !camposPrincipales.value.includes(key as any)),
)

// Cuenta cuántas medidas secundarias ya tienen un dato ingresado para mostrar el indicador
const secundariosConValor = computed(() =>
  camposSecundarios.value.filter((key) => tieneValor(key)).length,
)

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

// Semáforo visual sutil para los 5 signos vitales clave
function estadoVital(key: string): 'normal' | 'warning' | 'alert' {
  if (key === 'presionArterial') {
    const s = Number(sis.value)
    const d = Number(dia.value)
    if (!s && !d) return 'normal'
    if ((s && (s < 85 || s >= 160)) || (d && (d < 55 || d >= 100))) return 'alert'
    if ((s && (s < 90 || s >= 140)) || (d && (d < 60 || d >= 90))) return 'warning'
    return 'normal'
  }

  const raw = String((props.form as any)[key] ?? '').trim()
  if (!raw) return 'normal'
  const val = Number(raw)
  if (Number.isNaN(val)) return 'normal'

  if (key === 'temp') {
    if (val < 35.5 || val >= 38.5) return 'alert'
    if (val < 36.0 || val >= 37.6) return 'warning'
  } else if (key === 'spo2') {
    if (val < 90) return 'alert'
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

function estadoCardClass(key: string) {
  const estado = estadoVital(key)
  if (estado === 'alert') {
    return 'border-red-300 bg-red-50/50 focus-within:border-red-400 focus-within:ring-red-500/15'
  }
  if (estado === 'warning') {
    return 'border-amber-300 bg-amber-50/50 focus-within:border-amber-400 focus-within:ring-amber-500/15'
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
