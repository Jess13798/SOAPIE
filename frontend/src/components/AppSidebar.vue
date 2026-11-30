<!-- Propósito: Menú lateral de navegación del dashboard. -->

<template>
  <aside
    :class="[
      'flex h-full flex-col border-r border-sky-900 bg-sky-800 text-white transition-all duration-300 ease-in-out',
      isCollapsed ? 'w-16' : 'w-48'
    ]"
  >
    <nav class="flex flex-col gap-1.5 px-2.5 py-3">
      <button
        v-for="item in navItems"
        :key="item.view"
        type="button"
        @click="handleNavClick(item.view)"
        :class="[
          'flex items-center rounded-lg transition-all duration-200',
          isCollapsed ? 'justify-center h-10 w-10 mx-auto' : 'gap-2.5 px-3 py-2 text-sm font-medium',
          activeView === item.view ? 'bg-sky-700/80 text-white shadow-xs' : 'text-sky-100/85 hover:bg-sky-700/40'
        ]"
        :title="isCollapsed ? item.label : ''"
      >
        <component
          :is="item.icon"
          :class="['flex-shrink-0', isCollapsed ? 'h-5 w-5' : 'h-4 w-4', activeView === item.view ? 'text-sky-200' : 'text-sky-100/70']"
        />
        <span v-if="!isCollapsed" class="whitespace-nowrap overflow-hidden">
          {{ item.label }}
        </span>
      </button>
    </nav>
  </aside>
</template>

<script setup lang="ts">
import { Users, Activity } from 'lucide-vue-next'

defineProps<{
  activeView: string
  isCollapsed?: boolean
}>()

const emit = defineEmits<{
  changeView: [view: string]
}>()

const navItems = [
  { view: 'pacientes', label: 'Pacientes', icon: Users },
  { view: 'vitales', label: 'Signos Vitales', icon: Activity },
]

function handleNavClick(view: string) {
  emit('changeView', view)
}
</script>
