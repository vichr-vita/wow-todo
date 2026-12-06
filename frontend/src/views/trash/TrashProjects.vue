<template>
	<div>
		<Teleport
			defer
			to="#trash-actions"
		>
			<XButton
				v-cy="'emptyProjectTrash'"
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
				<ul class="trashed-projects">
					<li
						v-for="project in items"
						:key="project.id"
						v-cy="'trashedProject'"
						:data-trash-row="project.id"
					>
						<div class="trashed-project">
							<span class="trashed-project__title">{{ project.title }}</span>
							<BaseButton
								v-if="project.trashed_sub_projects?.length"
								v-cy="'toggleTrashedSubProjects'"
								class="trashed-project__toggle"
								:aria-expanded="expanded.has(project.id)"
								@click="toggle(project.id)"
							>
								<span
									class="trashed-project__expander"
									:class="{'is-expanded': expanded.has(project.id)}"
									aria-hidden="true"
								/>
								{{ $t('trash.subProjects', project.trashed_sub_projects.length) }}
							</BaseButton>
							<span
								v-tooltip="formatDateLong(project.deleted_at)"
								class="trashed-project__meta"
							>
								{{ deletedLabel(project) }} ·
								{{ $t('trash.daysLeftShort', trashDaysLeft(project.deleted_at ?? '')) }}
							</span>
							<TrashRowActions
								:pending="isPending(project.id)"
								can-delete-forever
								restore-cy="restoreProject"
								delete-forever-cy="deleteProjectForever"
								@restore="restore(project.id)"
								@deleteForever="confirmDeleteForever(project)"
							/>
						</div>
						<ul
							v-if="expanded.has(project.id)"
							v-cy="'trashedSubProjects'"
							class="trashed-sub-projects"
						>
							<li
								v-for="sub in project.trashed_sub_projects"
								:key="sub.id"
								:style="{paddingInlineStart: `${(sub.depth ?? 1) * 1.25}rem`}"
							>
								{{ sub.title }}
							</li>
						</ul>
					</li>
				</ul>
			</div>
			<p
				v-else-if="showEmptyState"
				ref="emptyStateElement"
				tabindex="-1"
				class="trash-empty"
			>
				{{ $t('trash.noProjects') }}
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
				<span>{{ $t('trash.deleteProjectForeverModal.header') }}</span>
			</template>
			<template #text>
				<p class="tw:text-balance">
					{{ $t('trash.deleteProjectForeverModal.text', {project: itemToDelete?.title}) }}
				</p>
			</template>
		</Modal>

		<EmptyTrashModal
			v-model:include-others="includeOthers"
			:enabled="showEmptyModal"
			:count="emptyCount"
			:texts="{text: 'trash.emptyProjectsModal.text', byOthers: 'trash.emptyProjectsModal.byOthers', includeOthers: 'trash.emptyProjectsModal.includeOthers'}"
			@close="closeEmptyModal()"
			@submit="emptyTrash()"
		/>
	</div>
</template>

<script setup lang="ts">
import {computed, reactive} from 'vue'
import {useQuery} from '@tanstack/vue-query'

import BaseButton from '@/components/base/BaseButton.vue'
import Modal from '@/components/misc/Modal.vue'
import PaginationEmit from '@/components/misc/PaginationEmit.vue'
import EmptyTrashModal from '@/components/trash/EmptyTrashModal.vue'
import TrashRowActions from '@/components/trash/TrashRowActions.vue'

import {
	projectTrashCountQuery,
	trashDaysLeft,
	trashedProjectsQuery,
	useDeleteProjectPermanentlyMutation,
	useEmptyProjectTrashMutation,
	useRestoreProjectMutation,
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
	query: page => useQuery(computed(() => trashedProjectsQuery(page.value))),
	restore: useRestoreProjectMutation(),
	deleteForever: useDeleteProjectPermanentlyMutation(),
	count: enabled => useQuery(computed(() => ({...projectTrashCountQuery(), enabled: enabled.value}))),
	empty: useEmptyProjectTrashMutation(),
})

const showListLoading = useDelayedLoading(isFetching)
const expanded = reactive(new Set<number>())
function toggle(projectId: number) {
	if (!expanded.delete(projectId)) {
		expanded.add(projectId)
	}
}
</script>

<style lang="scss" scoped>
.trashed-projects {
	list-style: none;
	margin: 0;
	padding: 0;
}

.trashed-project {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: .5rem;
	padding: wow-px(1) wow-px(4);
	color: var(--wow-gold);
	text-shadow: 1px 1px 0 #000000;

	&:hover,
	&:focus-within {
		color: var(--wow-white);
		background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
	}
}

.trashed-project__title {
	min-inline-size: 0;
	overflow-wrap: anywhere;
}

.trashed-project__toggle {
	display: inline-flex;
	align-items: center;
	gap: .25rem;
	color: var(--wow-header);
	font-size: .9em;

	&:hover {
		color: var(--wow-white);
	}
}

// The quest log's plus and minus buttons that open and close a zone header.
.trashed-project__expander {
	inline-size: wow-px(14);
	block-size: wow-px(14);
	background: url('#{$wow-textures}/buttons/ui-plusbutton-up.png') center / 100% 100% no-repeat;

	&.is-expanded {
		background-image: url('#{$wow-textures}/buttons/ui-minusbutton-up.png');
	}
}

.trashed-project__meta {
	margin-inline-start: auto;
	padding-inline: .25rem .5rem;
	color: var(--wow-gray);
	font-size: .85em;
	white-space: nowrap;
}

// On a phone the meta line starts at the left and the actions keep to the right.
@media screen and (max-width: $tablet) {
	.trashed-project__meta {
		margin-inline-start: 0;
	}

	:deep(.trash-row-actions) {
		margin-inline-start: auto;
	}
}

.trashed-sub-projects {
	list-style: none;
	margin: 0 0 .5rem;
	padding: 0 .4rem;
	color: var(--wow-header);
	font-size: .9em;

	li {
		padding-block: .15rem;
	}
}

.trash-empty {
	padding-block: wow-px(24);
	color: var(--wow-white);
	text-align: center;
	text-shadow: 1px 1px 0 #000000;
}
</style>
