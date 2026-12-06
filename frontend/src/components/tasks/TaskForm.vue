<!--
	The Gantt view's bottom button row: an edit box and a red Accept button, like the
	other quest views. It hands the typed title to `createTask`, which sets the dates.
-->
<template>
	<form
		class="add-new-task"
		@submit.prevent="submit"
	>
		<label
			class="is-sr-only"
			:for="inputId"
		>{{ $t('project.list.addPlaceholder') }}</label>
		<input
			:id="inputId"
			v-model="newTaskTitle"
			class="input"
			type="text"
			:placeholder="$t('project.list.addPlaceholder')"
		>
		<XButton
			:shadow="false"
			:disabled="newTaskTitle.trim() === '' || creating || undefined"
			@click="submit"
		>
			{{ $t('project.list.add') }}
		</XButton>
	</form>
</template>

<script setup lang="ts">
import {ref, useId} from 'vue'
import {useI18n} from 'vue-i18n'
import type {Task as ITask} from '@/client/generated'

import {playSound} from '@/helpers/wowSound'
import {useQuestDraft} from '@/composables/useQuestDraft'
import {error, success} from '@/message'

const props = defineProps<{
	createTask: (title: string) => Promise<ITask>
}>()

const {t} = useI18n({useScope: 'global'})

const inputId = useId()
const newTaskTitle = useQuestDraft()
const creating = ref(false)

async function submit() {
	const title = newTaskTitle.value.trim()
	if (title === '' || creating.value) {
		return
	}
	creating.value = true
	try {
		const task = await props.createTask(title)
		newTaskTitle.value = ''
		playSound('quest-accept')
		success({message: t('task.accepted', {title: task.title})})
	} catch (e) {
		error(e)
	} finally {
		creating.value = false
	}
}
</script>

<style scoped lang="scss">
.add-new-task {
	display: flex;
	flex: 1 1 auto;
	align-items: center;
	gap: wow-px(8);
	min-inline-size: 0;

	.input {
		flex: 1 1 auto;
		min-inline-size: 0;
		block-size: var(--wow-button-height);
	}

	.button {
		flex-shrink: 0;
	}
}
</style>
