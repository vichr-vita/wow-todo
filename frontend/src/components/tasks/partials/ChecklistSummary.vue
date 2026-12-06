<!-- "1 of 4 objectives" under a quest title or on a card, in the colour of the text around it. -->
<template>
	<span
		v-if="checklist.total > 0"
		class="checklist-summary"
	>{{ label }}</span>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import { useI18n } from 'vue-i18n'

import {getChecklistStatistics} from '@/helpers/checklistFromText'
import type {Task as ITask} from '@/client/generated'

const props = defineProps<{
	task: ITask
}>()

const checklist = computed(() => getChecklistStatistics((props.task.description ?? '')))

const allDone = computed(() => checklist.value.total === checklist.value.checked)

const {t} = useI18n({useScope: 'global'})
const label = computed(() => {
	return allDone.value
		? t('task.checklistAllDone', {...checklist.value})
		: t('task.checklistTotal', {...checklist.value})
})
</script>

<style scoped lang="scss">
.checklist-summary {
	color: inherit;
	font-size: .9em;
}
</style>
