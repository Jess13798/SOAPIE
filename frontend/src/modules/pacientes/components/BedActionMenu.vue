<!-- Propósito: Botones directos de acción para cambiar de cama y transferir de servicio. -->

<template>
  <button
    type="button"
    @click.stop="emit('view-bed', props.patient)"
    class="flex items-center justify-center rounded-full bg-blue-500 p-2 text-white hover:bg-blue-600 focus:ring-2 focus:ring-blue-500/50 transition-all shadow-sm shadow-blue-200/50"
    title="Cambiar de cama"
  >
    <Bed class="h-5 w-5" />
  </button>
  <button
    type="button"
    @click.stop="emit('view-transfer', props.patient)"
    class="flex items-center justify-center rounded-full bg-indigo-500 p-2 text-white hover:bg-indigo-600 focus:ring-2 focus:ring-indigo-500/50 transition-all shadow-sm shadow-indigo-200/50"
    title="Transferencia a otro servicio"
  >
    <ArrowLeftRight class="h-5 w-5" />
  </button>
</template>

<script setup lang="ts">
import { Bed, ArrowLeftRight } from 'lucide-vue-next'
import type { Patient } from '@/types'

const props = defineProps<{
  patient: Patient
}>()

const emit = defineEmits<{
  'view-bed': [patient: Patient]
  'view-transfer': [patient: Patient]
}>()
</script>
