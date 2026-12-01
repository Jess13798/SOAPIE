<!-- Propósito: Menú moderno de usuario en la barra superior con iniciales y cierre de sesión. -->

<template>
  <div ref="containerRef" class="relative">
    <button
      type="button"
      class="flex items-center gap-2.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 backdrop-blur-xs transition-all hover:border-white/30 hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-sky-300/50"
      :aria-expanded="isOpen"
      aria-haspopup="menu"
      @click="isOpen = !isOpen"
    >
      <div
        class="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-sky-500 text-xs font-bold tracking-wide text-white shadow-xs ring-1 ring-white/25"
      >
        {{ initials }}
      </div>
      <div class="hidden sm:flex flex-col items-start text-left max-w-[180px]">
        <span class="w-full truncate text-xs font-semibold text-white leading-tight">
          {{ displayName }}
        </span>
      </div>
      <ChevronDown
        class="h-4 w-4 text-sky-200 transition-transform duration-200"
        :class="{ 'rotate-180': isOpen }"
      />
    </button>

    <Transition name="fade">
      <div
        v-if="isOpen"
        role="menu"
        class="absolute right-0 mt-2 w-48 origin-top-right rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-lg ring-1 ring-black/5 z-50"
      >
        <div class="sm:hidden border-b border-slate-100 px-3 py-2 mb-1">
          <p class="truncate text-xs font-semibold text-slate-700">{{ displayName }}</p>
        </div>
        <button
          type="button"
          role="menuitem"
          class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
          @click="handleLogout"
        >
          <LogOut class="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronDown, LogOut } from 'lucide-vue-next'
import { limpiarSesion } from '@/services/api'

const props = defineProps<{
  nombre: string
}>()

const router = useRouter()
const isOpen = ref(false)
const containerRef = ref<HTMLElement | null>(null)

// Formatea el nombre del usuario en formato Título (ej. "Juan Pérez")
const displayName = computed(() => {
  const raw = (props.nombre || '').trim()
  if (!raw) return 'Usuario'
  return raw
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
})

// Genera hasta 2 iniciales para el avatar del usuario
const initials = computed(() => {
  const parts = (props.nombre || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'US'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
})

// Limpia el token de sesión y redirige al login
function handleLogout() {
  isOpen.value = false
  limpiarSesion()
  router.push('/')
}

// Cierra el menú desplegable si el usuario hace clic fuera del componente
function handleClickOutside(event: MouseEvent) {
  if (!isOpen.value) return
  if (containerRef.value && !containerRef.value.contains(event.target as Node)) {
    isOpen.value = false
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isOpen.value) {
    isOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('click', handleClickOutside)
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('click', handleClickOutside)
  window.removeEventListener('keydown', handleKeydown)
})
</script>
