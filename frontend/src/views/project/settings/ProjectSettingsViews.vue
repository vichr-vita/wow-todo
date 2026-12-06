<script setup lang="ts">
import CreateEdit from '@/components/misc/CreateEdit.vue'
import {computed, watch, ref} from 'vue'
import type {ProjectView} from '@/client/generated'
import {
	createProjectViewDraft,
	createProjectViewUpdate,
	useCreateProjectViewMutation,
	useDeleteProjectViewMutation,
	useUpdateProjectViewMutation,
	type ProjectViewDraft,
} from '@/client/queries/projectViews'
import ViewEditForm from '@/components/project/views/ViewEditForm.vue'
import XButton from '@/components/input/Button.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import {PERMISSIONS} from '@/constants/permissions'
import Message from '@/components/misc/Message.vue'
import {draggableFor} from '@/components/base/Draggable'
import {calculateItemPosition} from '@/helpers/calculateItemPosition'
import {useProject} from '@/composables/useProject'
import {useProjectViews} from '@/composables/useProjectViews'
import ErrorMessage from '@/components/misc/Error.vue'

const props = defineProps<{
	projectId: number
}>()

const draggable = draggableFor<ProjectView>()

const query = useProjectViews(() => props.projectId)
// useProject snapshots its project, which suits the permission check but would freeze the table.
const {project, error: projectError} = useProject(() => props.projectId)
const loadError = computed(() => projectError.value ?? query.error.value)

const views = ref<ProjectView[]>([])
watch(
	query.views,
	allViews => {
		views.value = [...allViews]
	},
	{
		deep: true,
		immediate: true,
	},
)

const showCreateForm = ref(false)

type EditableProjectView = ProjectViewDraft & Pick<ProjectView, 'id' | 'project_id'>
const createNewView = (): EditableProjectView => ({
	...createProjectViewDraft(),
	project_id: props.projectId,
})
const newView = ref<EditableProjectView>(createNewView())
const viewIdToDelete = ref<number | null>(null)
const showDeleteModal = ref(false)
const viewToEdit = ref<ProjectView | null>(null)

const isCurrentProject = ({projectId}: {projectId: number}) => props.projectId === projectId
const create = useCreateProjectViewMutation(isCurrentProject)
const update = useUpdateProjectViewMutation(undefined, isCurrentProject)
const remove = useDeleteProjectViewMutation(isCurrentProject)

const isSaving = computed(() => update.isPending.value)
const isLoading = computed(() => query.isPending.value || create.isPending.value)

watch(() => props.projectId, () => {
	showCreateForm.value = false
	newView.value = createNewView()
	viewIdToDelete.value = null
	showDeleteModal.value = false
	viewToEdit.value = null
})

const isAdmin = computed(() => project.value?.max_permission === PERMISSIONS.ADMIN)

async function createView() {
	if (!showCreateForm.value) {
		showCreateForm.value = true
		return
	}

	if (newView.value.title === '') {
		return
	}

	const projectId = props.projectId
	try {
		newView.value.bucket_configuration_mode = newView.value.view_kind === 'kanban'
			? newView.value.bucket_configuration_mode
			: 'none'

		await create.mutateAsync({projectId, view: newView.value})
		if (props.projectId !== projectId) {
			return
		}
		showCreateForm.value = false
		newView.value = createNewView()
	} catch {
		// Mutation callbacks report errors for the current project.
	}
}

async function deleteView(viewId: number | null) {
	if (!viewId) {
		return
	}

	const projectId = props.projectId
	try {
		await remove.mutateAsync({projectId, viewId})
		if (props.projectId !== projectId) {
			return
		}
		showDeleteModal.value = false
	} catch {
		// Keep the delete dialog open when the request fails.
	}
}

async function saveView(view: ProjectView) {
	if (!view.id) {
		return
	}
	const updated = createProjectViewUpdate(view)
	if (updated.view_kind !== 'kanban') {
		updated.bucket_configuration_mode = 'none'
	}

	const projectId = props.projectId
	try {
		await update.mutateAsync({
			projectId,
			viewId: view.id,
			view: updated,
		})
		if (props.projectId !== projectId) {
			return
		}
		viewToEdit.value = null
	} catch {
		// Keep the edit form open when the request fails.
	}
}

// The arrow buttons move a view one place: the keyboard and tap counterpart of dragging.
function moveView(index: number, offset: -1 | 1) {
	const target = index + offset
	const reordered = [...views.value]
	const [view] = reordered.splice(index, 1)
	if (!view || target < 0 || target > reordered.length) {
		return
	}
	reordered.splice(target, 0, view)
	views.value = reordered
	void saveViewPosition({newIndex: target})
}

async function saveViewPosition(e: {newIndex: number}) {
	const view = views.value[e.newIndex]
	if (!view?.id) {
		return
	}
	const viewBefore = views.value[e.newIndex - 1]
	const viewAfter = views.value[e.newIndex + 1]

	const position = calculateItemPosition(
		viewBefore?.position,
		viewAfter?.position,
	)

	const projectId = props.projectId
	try {
		await update.mutateAsync({
			projectId,
			viewId: view.id,
			view: createProjectViewUpdate({...view, position}),
		})
	} catch {
		// Mutation callbacks report errors for the current project.
	}
}
</script>

<template>
	<CreateEdit
		:title="$t('project.views.header')"
		:primary-label="$t('misc.save')"
		:has-primary-action="false"
		scroll-body
	>
		<ErrorMessage v-if="loadError" />
		<template v-else>
			<ViewEditForm
				v-if="showCreateForm"
				v-model="newView"
				class="mbe-4"
			/>
			<div
				v-if="isAdmin"
				class="is-flex is-justify-content-end mbe-4"
			>
				<XButton
					:loading="isLoading"
					:disabled="showCreateForm && newView.title === ''"
					@click="createView"
				>
					{{ $t('project.views.create') }}
				</XButton>
			</div>

			<Message v-if="!isAdmin">
				{{ $t('project.views.onlyAdminsCanEdit') }}
			</Message>

			<div
				v-if="views?.length > 0"
				class="has-horizontal-overflow"
			>
				<!-- A key bindings style list: the view's name in gold, its kind in gray, its buttons at the end.
				The column headers stay for screen readers only. -->
				<table class="table has-actions is-fullwidth view-list">
					<thead class="is-sr-only">
						<tr>
							<th>{{ $t('project.views.title') }}</th>
							<th>{{ $t('project.views.kind') }}</th>
							<th class="has-text-end">
								{{ $t('project.views.actions') }}
							</th>
						</tr>
					</thead>
					<draggable
						v-model="views"
						tag="tbody"
						item-key="id"
						handle=".handle"
						:animation="100"
						@end="saveViewPosition"
					>
						<template #item="{element: v, index}">
							<tr>
								<template v-if="viewToEdit !== null && viewToEdit.id === v.id">
									<td colspan="3">
										<ViewEditForm
											v-model="viewToEdit"
											class="mbe-4"
											:loading="isSaving"
											:show-save-buttons="true"
											@cancel="viewToEdit = null"
											@update:modelValue="saveView"
										/>
									</td>
								</template>
								<template v-else>
									<td class="view-name">
										{{ v.title }}
									</td>
									<td class="view-kind">
										{{ $t(`project.${v.view_kind}.title`) }}
									</td>
									<td class="has-text-end actions">
										<XButton
											v-if="isAdmin"
											class="is-danger"
											:aria-label="$t('project.views.delete')"
											@click="() => {
												viewIdToDelete = v.id ?? null
												showDeleteModal = true
											}"
										>
											{{ $t('misc.delete') }}
										</XButton>
										<XButton
											v-if="isAdmin"
											:aria-label="$t('project.views.edit')"
											data-sound="click"
											@click="viewToEdit = {...v}"
										>
											{{ $t('input.editor.edit') }}
										</XButton>
										<!-- The game's up and down arrows: press one to move the view a place, or drag them. -->
										<span
											v-tooltip="$t('project.views.dragToSort')"
											class="handle"
										>
											<BaseButton
												class="move-button is-up"
												:aria-label="$t('project.views.moveUp', {view: v.title})"
												:disabled="index === 0"
												data-sound="click"
												@click="moveView(index, -1)"
											/>
											<BaseButton
												class="move-button is-down"
												:aria-label="$t('project.views.moveDown', {view: v.title})"
												:disabled="index === views.length - 1"
												data-sound="click"
												@click="moveView(index, 1)"
											/>
										</span>
									</td>
								</template>
							</tr>
						</template>
					</draggable>
				</table>
			</div>
		</template>
	</CreateEdit>

	<Modal
		:enabled="showDeleteModal"
		@close="showDeleteModal = false"
		@submit="deleteView(viewIdToDelete)"
	>
		<template #header>
			<span>{{ $t('project.views.delete') }}</span>
		</template>

		<template #text>
			<p>{{ $t('project.views.deleteText') }}</p>
		</template>
	</Modal>
</template>

<style lang="scss" scoped>
.view-list td {
	vertical-align: middle;

	// Narrower cells on a phone leave "Quest Log" room for one line beside the buttons.
	@media screen and (max-width: $tablet) {
		padding-inline: .4em;
	}
}

.view-name {
	@include wow-text-gold;
}

.view-kind {
	color: var(--wow-gray);
	white-space: nowrap;
}

.handle {
	display: flex;
	flex: none;
	flex-direction: column;
	cursor: grab;
}

// The scroll bar's arrow buttons; the art fills the middle 20 of its 32 pixels.
.move-button {
	inline-size: wow-px(20);
	block-size: wow-px(19);
	background: url('#{$wow-textures}/buttons/ui-scrollbar-scrollupbutton-up.png') center / 160% 160% no-repeat;

	&:active:not(:disabled) {
		background-image: url('#{$wow-textures}/buttons/ui-scrollbar-scrollupbutton-down.png');
	}

	&:disabled {
		background-image: url('#{$wow-textures}/buttons/ui-scrollbar-scrollupbutton-disabled.png');
		cursor: default;
	}

	&.is-down {
		background-image: url('#{$wow-textures}/buttons/ui-scrollbar-scrolldownbutton-up.png');

		&:active:not(:disabled) {
			background-image: url('#{$wow-textures}/buttons/ui-scrollbar-scrolldownbutton-down.png');
		}

		&:disabled {
			background-image: url('#{$wow-textures}/buttons/ui-scrollbar-scrolldownbutton-disabled.png');
		}
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
	}
}

.actions {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: flex-end;
	gap: wow-px(6);

	// On a phone Delete and Edit share a line and the arrows sit under them, side by side.
	@media screen and (max-width: $tablet) {
		display: grid;
		grid-template-columns: repeat(2, auto);
		justify-content: end;

		.handle {
			grid-column: 1 / -1;
			flex-direction: row;
			justify-self: end;
		}
	}
}
</style>
