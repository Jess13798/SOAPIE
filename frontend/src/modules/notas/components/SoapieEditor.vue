<!-- Propósito: Editor unificado en columna única (S → O → A → P → I → E) con paneles contextuales hacia abajo. -->

<template>
  <div ref="editorRef" class="flex flex-col gap-3">
    <template v-for="tab in visibleTabs" :key="tab.id">
      <div
        :ref="(el) => setCardRef(tab.id, el as HTMLElement | null)"
        :class="[
          'flex flex-col rounded-xl border bg-white shadow-xs transition-all overflow-visible',
          activeTab === tab.id
            ? 'border-sky-400 ring-2 ring-sky-500/15'
            : 'border-slate-200 hover:border-slate-300'
        ]"
        @click="selectTab(tab.id)"
      >
        <!-- Cabecera compacta de la sección -->
        <div class="flex items-center justify-between gap-2 rounded-t-xl border-b border-sky-100 bg-sky-50/80 px-3 py-2">
          <div class="flex items-center gap-2 min-w-0">
            <span
              :class="[
                'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-xs font-black uppercase',
                activeTab === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-sky-100 text-sky-800'
              ]"
            >
              {{ tab.id }}
            </span>
            <label
              :for="`soapie-${tab.id}`"
              class="text-xs font-bold uppercase tracking-wide text-slate-700 cursor-pointer truncate"
            >
              {{ tab.label }}
            </label>
          </div>

          <!-- Indicador de dolor seleccionado en Plan (inicial) o Evaluación (final) -->
          <span
            v-if="tab.id === 'p' && painScore !== null && activeTab !== 'p'"
            :class="[
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
              painBadgeClass(painScore)
            ]"
          >
            <WongBakerFace :score="painScore" size-class="h-4 w-4" />
            <span>Dolor inicial: {{ painScore }}/10</span>
          </span>
          <span
            v-else-if="tab.id === 'e' && evalPainScore !== null && activeTab !== 'e'"
            :class="[
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
              painBadgeClass(evalPainScore)
            ]"
          >
            <WongBakerFace :score="evalPainScore" size-class="h-4 w-4" />
            <span>Dolor final: {{ evalPainScore }}/10</span>
          </span>
        </div>

        <!-- Cuadro de texto principal (siempre arriba, nunca se desplaza al abrir paneles) -->
        <textarea
          :id="`soapie-${tab.id}`"
          :ref="(el) => setTextareaRef(tab.id, el as HTMLTextAreaElement | null)"
          v-model="(form as any)[tab.id]"
          :placeholder="(soapiePlaceholders as any)[tab.id]"
          :disabled="readOnly"
          rows="4"
          class="min-h-[96px] w-full border-none bg-transparent px-3.5 py-3 text-[13px] font-medium text-slate-800 leading-relaxed focus:outline-none focus:ring-0 resize-none overflow-hidden placeholder:italic placeholder:text-slate-400 disabled:opacity-100 disabled:text-slate-800"
          @focus="selectTab(tab.id)"
          @input="onTextareaInput(tab.id)"
        ></textarea>

        <!-- Escala de caras Wong-Baker debajo del texto (Dolor inicial en Plan) -->
        <fieldset
          v-if="tab.id === 'p' && (activeTab === 'p' || (readOnly && painScore !== null))"
          class="border-t border-slate-100 bg-sky-50/60 px-3 py-2"
        >
          <legend class="text-[10px] font-black uppercase tracking-wide text-slate-700 mb-1.5">
            Escala de caras Wong-Baker — Dolor inicial (opcional)
          </legend>
          <div class="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            <button
              v-for="face in WONG_BAKER_FACES"
              :key="face.score"
              type="button"
              :disabled="readOnly"
              :aria-label="`${face.score} de 10: ${face.meaning}`"
              :aria-pressed="painScore === face.score"
              :title="`${face.score}/10 — ${face.meaning}`"
              :class="[
                'flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors disabled:cursor-default',
                painScore === face.score
                  ? 'border-sky-700 bg-sky-100 text-sky-950 ring-1 ring-sky-600'
                  : 'border-transparent bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50'
              ]"
              @click.stop="painScore = painScore === face.score ? null : face.score"
            >
              <WongBakerFace :score="face.score" size-class="h-6 w-6" />
              <span class="flex min-w-0 flex-col text-left">
                <span class="text-[10px] font-black leading-none">{{ face.score }}/10</span>
                <span class="whitespace-normal text-[9px] leading-tight text-slate-500">{{ face.meaning }}</span>
              </span>
            </button>
          </div>
        </fieldset>

        <!-- Escala de caras Wong-Baker debajo del texto (Dolor final en Evaluación) -->
        <fieldset
          v-if="tab.id === 'e' && (activeTab === 'e' || (readOnly && evalPainScore !== null))"
          class="border-t border-slate-100 bg-emerald-50/60 px-3 py-2"
        >
          <legend class="text-[10px] font-black uppercase tracking-wide text-slate-700 mb-1.5">
            Escala de caras Wong-Baker — Dolor final / Evaluación (opcional)
          </legend>
          <div class="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            <button
              v-for="face in WONG_BAKER_FACES"
              :key="`eval-${face.score}`"
              type="button"
              :disabled="readOnly"
              :aria-label="`Evaluación ${face.score} de 10: ${face.meaning}`"
              :aria-pressed="evalPainScore === face.score"
              :title="`${face.score}/10 — ${face.meaning}`"
              :class="[
                'flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors disabled:cursor-default',
                evalPainScore === face.score
                  ? 'border-emerald-700 bg-emerald-100 text-emerald-950 ring-1 ring-emerald-600'
                  : 'border-transparent bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50'
              ]"
              @click.stop="evalPainScore = evalPainScore === face.score ? null : face.score"
            >
              <WongBakerFace :score="face.score" size-class="h-6 w-6" />
              <span class="flex min-w-0 flex-col text-left">
                <span class="text-[10px] font-black leading-none">{{ face.score }}/10</span>
                <span class="whitespace-normal text-[9px] leading-tight text-slate-500">{{ face.meaning }}</span>
              </span>
            </button>
          </div>
        </fieldset>

        <!-- Panel contextual siempre visible debajo del texto (NANDA en A, Servicios CPT en P) -->
        <div
          v-if="$slots[`after-${tab.id}`]"
          class="border-t border-slate-100 bg-slate-50/50 p-3"
        >
          <slot :name="`after-${tab.id}`" />
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { NotaFormState } from '../notaForm'
import { WONG_BAKER_FACES, type WongBakerScore } from '../wongBaker'
import WongBakerFace from './WongBakerFace.vue'

type SectionId = 's' | 'o' | 'a' | 'p' | 'i' | 'e'

const props = defineProps<{
  form: NotaFormState
  readOnly?: boolean
  // Cuando es false, el textarea de Análisis se oculta en notas nuevas sin
  // análisis previo: el Análisis se arma con los diagnósticos NANDA elegidos.
  permiteEditarAnalisis?: boolean
}>()

// Sección SOAPIE activa. Se sincroniza con el padre (v-model:section) para que
// los paneles contextuales (NANDA en A, Wong-Baker y CPT en P) se desplieguen hacia abajo.
const activeTab = defineModel<SectionId | null>('section', { default: null })
const painScore = defineModel<WongBakerScore | null>('painScore', { default: null })
const evalPainScore = defineModel<WongBakerScore | null>('evalPainScore', { default: null })

const editorRef = ref<HTMLElement | null>(null)
const cardRefs: Partial<Record<SectionId, HTMLElement | null>> = {}
const textareaRefs: Partial<Record<SectionId, HTMLTextAreaElement | null>> = {}

function setCardRef(id: SectionId, el: HTMLElement | null) {
  cardRefs[id] = el
}

function findScrollContainer(el: HTMLElement | null): HTMLElement | null {
  let parent = el?.parentElement ?? null
  while (parent) {
    const style = window.getComputedStyle(parent)
    const overflowY = style.overflowY
    if ((overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight) {
      return parent
    }
    parent = parent.parentElement
  }
  return null
}

function autoResizeTextarea(el: HTMLTextAreaElement | null | undefined, { keepCaretVisible = false } = {}) {
  if (!el) return
  const scrollContainer = findScrollContainer(el)
  const prevScrollTop = scrollContainer ? scrollContainer.scrollTop : null
  const prevHeightPx = el.offsetHeight

  el.style.height = 'auto'
  const nextHeightNum = Math.max(el.scrollHeight, 96)
  el.style.height = `${nextHeightNum}px`

  if (scrollContainer && prevScrollTop !== null && scrollContainer.scrollTop !== prevScrollTop) {
    scrollContainer.scrollTop = prevScrollTop
  }

  // Si el usuario está escribiendo al final del cuadro y éste creció por debajo
  // del borde visible del contenedor, desplaza solo lo justo para mostrar la nueva línea.
  if (
    keepCaretVisible &&
    scrollContainer &&
    nextHeightNum > prevHeightPx &&
    document.activeElement === el &&
    el.selectionEnd === el.value.length
  ) {
    const elRect = el.getBoundingClientRect()
    const containerRect = scrollContainer.getBoundingClientRect()
    if (elRect.bottom > containerRect.bottom) {
      scrollContainer.scrollTop += (elRect.bottom - containerRect.bottom) + 12
    }
  }
}

function setTextareaRef(id: SectionId, el: HTMLTextAreaElement | null) {
  const prev = textareaRefs[id]
  textareaRefs[id] = el
  if (el && el !== prev) {
    autoResizeTextarea(el)
  }
}

function onTextareaInput(id: SectionId) {
  autoResizeTextarea(textareaRefs[id], { keepCaretVisible: true })
}

function resizeAllTextareas() {
  nextTick(() => {
    const firstEl = Object.values(textareaRefs).find((el): el is HTMLTextAreaElement => Boolean(el))
    const scrollContainer = findScrollContainer(firstEl ?? null)
    const prevScrollTop = scrollContainer ? scrollContainer.scrollTop : null

    for (const id of Object.keys(textareaRefs) as SectionId[]) {
      const el = textareaRefs[id]
      if (!el) continue
      el.style.height = 'auto'
      el.style.height = `${Math.max(el.scrollHeight, 96)}px`
    }

    if (scrollContainer && prevScrollTop !== null && scrollContainer.scrollTop !== prevScrollTop) {
      scrollContainer.scrollTop = prevScrollTop
    }
  })
}

const sectionIds: SectionId[] = ['s', 'o', 'a', 'p', 'i', 'e']

watch(
  () => sectionIds.map((id) => props.form[id]),
  (nextVals, prevVals) => {
    nextTick(() => {
      sectionIds.forEach((id, index) => {
        if (!prevVals || nextVals[index] !== prevVals[index]) {
          autoResizeTextarea(textareaRefs[id])
        }
      })
    })
  },
)

function selectTab(id: SectionId) {
  activeTab.value = id
}

function handleClickOutside(event: MouseEvent) {
  if (!activeTab.value) return
  const target = event.target as HTMLElement | null
  if (!target) return
  // No cerrar si el clic fue dentro del editor o dentro del desplegable NANDA teleportado al body
  if (editorRef.value?.contains(target)) return
  if (target.closest('#nanda-resultados')) return
  activeTab.value = null
}

onMounted(() => {
  window.addEventListener('mousedown', handleClickOutside)
  resizeAllTextareas()
})

onBeforeUnmount(() => {
  window.removeEventListener('mousedown', handleClickOutside)
})

function painBadgeClass(score: WongBakerScore) {
  if (score === 0) return 'border-emerald-300 bg-emerald-50 text-emerald-800'
  if (score === 2) return 'border-lime-300 bg-lime-50 text-lime-800'
  if (score === 4) return 'border-yellow-300 bg-yellow-50 text-yellow-800'
  if (score === 6) return 'border-amber-300 bg-amber-50 text-amber-800'
  if (score === 8) return 'border-orange-300 bg-orange-50 text-orange-800'
  return 'border-red-300 bg-red-50 text-red-800'
}

const clinicalTabs = [
  { id: 's', label: 'Subjetivo' },
  { id: 'o', label: 'Objetivo' },
  { id: 'a', label: 'Análisis' },
  { id: 'p', label: 'Plan' },
  { id: 'i', label: 'Intervención' },
  { id: 'e', label: 'Evaluación' },
] as const

const visibleTabs = computed(() =>
  clinicalTabs.filter((tab) => tab.id !== 'a' || props.permiteEditarAnalisis),
)

const soapiePlaceholders: Record<string, string> = {
  s: 'Paciente refiere...',
  o: 'Hallazgos observables...',
  a: 'Describa el análisis clínico del paciente...',
  p: 'Plan de acción...',
  i: 'Intervenciones realizadas...',
  e: 'Respuesta del paciente...',
}
</script>
