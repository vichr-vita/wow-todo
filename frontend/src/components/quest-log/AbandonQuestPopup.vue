<template>
	<Modal
		:enabled="task !== null"
		escape-sound="menu-close"
		@close="emit('close')"
		@submit="abandon"
	>
		<template #header>
			{{ $t('task.detail.abandonConfirm', {title: task?.title ?? ''}) }}
		</template>
		<template #actions>
			<XButton
				v-cy="'modalPrimary'"
				:loading="deleteTask.isPending.value"
				@click="abandon"
			>
				{{ $t('misc.doit') }}
			</XButton>
			<XButton
				data-sound="menu-close"
				@click="emit('close')"
			>
				{{ $t('misc.no') }}
			</XButton>
		</template>
	</Modal>
</template>

<script setup lang="ts">
// The game's `Abandon "<quest>"?` popup. Pass the quest to ask about, or null to hide it.
// On Yes the quest moves to the trash and a toast offers to undo.
import {useI18n} from 'vue-i18n'

import type {Task as ITask} from '@/client/generated'
import {useDeleteTaskMutation} from '@/client/queries/taskMutations'
import {useRestoreTaskMutation} from '@/client/queries/trash'
import {playSound} from '@/helpers/wowSound'
import {success} from '@/message'

const props = defineProps<{
	task: ITask | null,
}>()

const emit = defineEmits<{
	'close': [],
	'abandoned': [task: ITask],
}>()

const {t} = useI18n({useScope: 'global'})
const deleteTask = useDeleteTaskMutation()
const restoreTask = useRestoreTaskMutation()

async function abandon() {
	const task = props.task
	if (task?.id === undefined) {
		return
	}
	const id = task.id

	playSound('quest-abandon')
	try {
		await deleteTask.mutateAsync(id)
	} catch {
		// The mutation reports the error; the popup stays open so the user can retry or decline.
		return
	}

	emit('abandoned', task)
	success({message: t('task.detail.deleteSuccess')}, [{
		title: t('task.undo'),
		callback: () => restoreTask.mutate(id),
	}], {takeFocus: true})
}
</script>
