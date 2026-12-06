<template>
	<div>
		<Teleport
			defer
			to="#trash-actions"
		>
			<XButton
				v-cy="'emptyTaskTrash'"
				variant="secondary"
				danger
				:aria-disabled="total === 0 || undefined"
				@click="openEmptyModal()"
			>
				{{ $t('trash.empty') }}
			</XButton>
		</Teleport>

		<div
			ref="listElement"
			tabindex="-1"
		>
			<div
				v-if="items.length > 0"
				class="loader-container"
				:class="{'is-loading': showListLoading}"
			>
				<ul class="trashed-tasks">
					<li
						v-for="task in items"
						:key="task.id"
						v-cy="'trashedTask'"
						:data-trash-row="task.id"
						class="trashed-task"
					>
						<SingleTaskInlineReadonly
							:task="task"
							show-project
						/>
						<span
							v-tooltip="formatDateLong(task.deleted_at)"
							class="trashed-task-meta"
						>
							{{ deletedLabel(task) }} ·
							{{ $t('trash.daysLeftShort', trashDaysLeft(task.deleted_at ?? '')) }}
						</span>
						<TrashRowActions
							:pending="isPending(task.id)"
							:can-delete-forever="task.can_delete_permanently"
							restore-cy="restoreTask"
							delete-forever-cy="deleteTaskForever"
							@restore="restore(task.id)"
							@deleteForever="confirmDeleteForever(task)"
						/>
					</li>
				</ul>
			</div>
			<p
				v-else-if="showEmptyState"
				ref="emptyStateElement"
				tabindex="-1"
				class="trash-empty"
			>
				{{ $t('trash.noTasks') }}
			</p>
		</div>

		<PaginationEmit
			v-if="totalPages > 1"
			:total-pages="totalPages"
			:current-page="currentPage"
			@pageChanged="currentPage = $event"
		/>

		<Modal
			:enabled="itemToDelete !== null"
			@close="cancelDeleteForever()"
			@submit="deleteForever()"
		>
			<template #header>
				<span>{{ $t('trash.deleteForeverModal.header') }}</span>
			</template>
			<template #text>
				<p class="tw:text-balance">
					{{ $t('trash.deleteForeverModal.text', {task: itemToDelete?.title}) }}
				</p>
			</template>
		</Modal>

		<EmptyTrashModal
			v-model:include-others="includeOthers"
			:enabled="showEmptyModal"
			:count="emptyCount"
			:texts="{text: 'trash.emptyModal.text', byOthers: 'trash.emptyModal.byOthers', includeOthers: 'trash.emptyModal.includeOthers'}"
			@close="closeEmptyModal()"
			@submit="emptyTrash()"
		/>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useQuery} from '@tanstack/vue-query'

import Modal from '@/components/misc/Modal.vue'
import PaginationEmit from '@/components/misc/PaginationEmit.vue'
import SingleTaskInlineReadonly from '@/components/tasks/partials/SingleTaskInlineReadonly.vue'
import EmptyTrashModal from '@/components/trash/EmptyTrashModal.vue'
import TrashRowActions from '@/components/trash/TrashRowActions.vue'

import {
	taskTrashCountQuery,
	trashDaysLeft,
	trashedTasksQuery,
	useDeleteTaskPermanentlyMutation,
	useEmptyTaskTrashMutation,
	useRestoreTaskMutation,
} from '@/client/queries/trash'
import {useDeletedLabel} from '@/composables/useDeletedLabel'
import {useTrashList} from '@/composables/useTrashList'
import {formatDateLong} from '@/helpers/time/formatDate'
import {useDelayedLoading} from '@/composables/useDelayedLoading'

const deletedLabel = useDeletedLabel({
	unknown: 'trash.deleted',
	by: 'trash.deletedBy',
	byYou: 'trash.deletedByYou',
})

const {
	currentPage,
	items,
	total,
	totalPages,
	isFetching,
	showEmptyState,
	listElement,
	emptyStateElement,
	isPending,
	itemToDelete,
	showEmptyModal,
	emptyCount,
	includeOthers,
	restore,
	confirmDeleteForever,
	cancelDeleteForever,
	deleteForever,
	openEmptyModal,
	closeEmptyModal,
	emptyTrash,
} = useTrashList({
	query: page => useQuery(computed(() => trashedTasksQuery(page.value))),
	restore: useRestoreTaskMutation(),
	deleteForever: useDeleteTaskPermanentlyMutation(),
	count: enabled => useQuery(computed(() => ({...taskTrashCountQuery(), enabled: enabled.value}))),
	empty: useEmptyTaskTrashMutation(),
})

const showListLoading = useDelayedLoading(isFetching)
</script>

<style lang="scss" scoped>
.trashed-tasks {
	list-style: none;
	margin: 0;
	padding: 0;
}

.trashed-task {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	padding: wow-px(1) wow-px(4);

	&:hover,
	&:focus-within {
		background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
	}

	// The quest text gives way so the meta and actions stay on its line when they fit.
	.task {
		flex: 1 1 16rem;
		cursor: default;
	}
}

.trashed-task-meta {
	margin-inline-start: auto;
	padding-inline: .75rem;
	color: var(--wow-gray);
	font-size: .85em;
	text-shadow: 1px 1px 0 #000000;
	white-space: nowrap;
}

// On a phone the meta line starts under the quest title and the actions keep to the right
// on the next line, like a mail line's sender and expiry.
@media screen and (max-width: $tablet) {
	.trashed-task-meta {
		margin-inline-start: wow-px(20);
		padding-inline: 0;
	}

	.trashed-task :deep(.trash-row-actions) {
		margin-inline-start: auto;
	}
}

.trash-empty {
	padding-block: wow-px(24);
	color: var(--wow-white);
	text-align: center;
	text-shadow: 1px 1px 0 #000000;
}
</style>
