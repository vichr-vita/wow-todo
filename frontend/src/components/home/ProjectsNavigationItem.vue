<template>
	<li
		class="list-menu loader-container is-loading-small"
		:class="{
			'is-loading': showLoading,
			'is-drop-target': isDropTarget,
		}"
		:data-project-id="project.id"
	>
		<div
			class="navigation-item"
			@contextmenu="openMenu"
		>
			<BaseButton
				v-if="canCollapse && childProjects?.length > 0"
				class="collapse-project-button"
				:aria-label="$t('navigation.toggleChildProjects')"
				@click="childProjectsOpen = !childProjectsOpen"
			>
				<Icon
					icon="chevron-down"
					:class="{ 'project-is-collapsed': !childProjectsOpen }"
				/>
			</BaseButton>
			<BaseButton
				:to="{ name: 'project.index', params: { projectId: project.id} }"
				class="list-menu-link"
				data-sound="quest-log-open"
				:class="{'router-link-exact-active': currentProject?.id === project.id}"
			>
				<span
					v-if="!canCollapse || childProjects?.length === 0"
					class="collapse-project-button-placeholder"
				/>
				<div class="color-bubble-wrapper">
					<span
						v-if="customIcon"
						class="saved-filter-icon icon menu-item-icon has-art"
						:style="{'--menu-art': `url('${projectIconUrl(customIcon)}')`}"
					>
						<Icon :icon="project.id < -1 ? 'filter' : 'layer-group'" />
					</span>
					<ColorBubble
						v-else-if="project.hex_color !== ''"
						:color="project.hex_color"
						:aria-label="$t('project.color')"
					/>
					<span
						v-else-if="project.id < -1"
						class="saved-filter-icon icon menu-item-icon has-art"
						style="

--menu-art: url('/wow/textures/icons/inv_misc_spyglass_02.png')"
					>
						<Icon icon="filter" />
					</span>
					<span
						v-else-if="isFavoritesPseudoProject(project)"
						class="saved-filter-icon icon menu-item-icon has-art"
						style="

--menu-art: url('/wow/textures/icons/inv_jewelry_talisman_01.png')"
					>
						<Icon icon="star" />
					</span>
					<span
						v-if="canEditOrder && project.id > 0 && typeof project.max_permission === 'number' && project.max_permission > PERMISSIONS.READ"
						class="icon menu-item-icon handle drag-handle"
						@mousedown.stop
						@click.stop.prevent
						@touchstart.stop
					>
						<Icon icon="grip-lines" />
					</span>
				</div>
				<span class="project-menu-title">{{ getProjectTitle(project) }}</span>
				<span
					v-if="project.is_shared"
					class="is-sr-only"
				>{{ $t('project.sharedWithOthers') }}</span>
			</BaseButton>
			<ProjectSettingsDropdown
				v-if="typeof project.max_permission === 'number' && project.max_permission > PERMISSIONS.READ"
				ref="settingsMenu"
				class="menu-list-dropdown"
				:project="project"
			/>
		</div>
		<ProjectsNavigation
			v-if="childProjectsOpen && canCollapse"
			:model-value="childProjects"
			:can-edit-order="true"
			:can-collapse="canCollapse"
		/>
	</li>
</template>

<script setup lang="ts">
import {computed, ref, onUnmounted, watch} from 'vue'
import {useProjects} from '@/composables/useProjects'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {useTaskDragState} from '@/composables/useTaskDragState'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {useStorage} from '@vueuse/core'

import type {ProjectResponse} from '@/client/queries/projects'

import BaseButton from '@/components/base/BaseButton.vue'
import ProjectSettingsDropdown from '@/components/project/ProjectSettingsDropdown.vue'
import {contextMenuPoint} from '@/helpers/contextMenu'
import {getProjectTitle} from '@/helpers/getProjectTitle'
import ColorBubble from '@/components/misc/ColorBubble.vue'
import ProjectsNavigation from '@/components/home/ProjectsNavigation.vue'
import {PERMISSIONS} from '@/constants/permissions'
import {isFavoritesPseudoProject} from '@/client/queries/projects'
import {projectIconUrl, useProjectIcon} from '@/composables/useProjectIcon'

const props = defineProps<{
	project: ProjectResponse,
	isLoading?: boolean,
	canCollapse?: boolean,
	canEditOrder?: boolean,
}>()

const showLoading = useDelayedLoading(() => props.isLoading)
const customIcon = useProjectIcon(() => props.project.id)

const {draggedTask} = useTaskDragState()
const isHoveredDuringDrag = ref(false)

// Track mouse position during drag to detect hover (mouseenter doesn't fire during drag)
function handleMouseMove(e: MouseEvent) {
	if (!draggedTask.value) {
		isHoveredDuringDrag.value = false
		return
	}

	// Synthetic drag events carry no pointer position, and elementsFromPoint throws on NaN
	if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) {
		return
	}

	const elementsUnderMouse = document.elementsFromPoint(e.clientX, e.clientY)
	const isOverThisProject = elementsUnderMouse.some(el => {
		const projectId = (el as HTMLElement).dataset?.projectId
		return projectId && parseInt(projectId, 10) === props.project.id
	})

	isHoveredDuringDrag.value = isOverThisProject
}

// Only add the listener when a task is being dragged
// Use capture phase to receive events before Sortable.js can prevent them
watch(draggedTask, task => {
	if (task) {
		document.addEventListener('mousemove', handleMouseMove, true)
		document.addEventListener('dragover', handleMouseMove, true)
	} else {
		document.removeEventListener('mousemove', handleMouseMove, true)
		document.removeEventListener('dragover', handleMouseMove, true)
		isHoveredDuringDrag.value = false
	}
}, {immediate: true})

onUnmounted(() => {
	document.removeEventListener('mousemove', handleMouseMove, true)
	document.removeEventListener('dragover', handleMouseMove, true)
})

// Show drop target highlight when a task is being dragged and this project is hovered
const isDropTarget = computed(() => {
	if (!draggedTask.value || !isHoveredDuringDrag.value) {
		return false
	}
	// Highlight any valid project (not a pseudo project, has write permission)
	// The actual drop logic will handle the case when it's the same project (no-op)
	return props.project.id > 0
		&& typeof props.project.max_permission === 'number'
		&& props.project.max_permission > PERMISSIONS.READ
})

const projectList = useProjects()
const {currentProject} = useCurrentProject()

// Persist open state across browser reloads. Using a separate ref for the state 
// allows us to use only one entry in local storage instead of one for every project id.
type OpenState = { [key: number]: boolean }
const childProjectsOpenState = useStorage<OpenState>('navigation-child-projects-open', {})
const childProjectsOpen = computed({
	get() {
		return childProjectsOpenState.value[props.project.id] ?? true
	},
	set(open) {
		childProjectsOpenState.value[props.project.id] = open
	},
})

const childProjects = computed(() => {
	return projectList.getChildProjects(props.project.id)
		.filter(p => !p.is_archived)
})


const settingsMenu = ref<InstanceType<typeof ProjectSettingsDropdown> | null>(null)

// A right click on a zone in the sidebar opens its settings menu at the pointer, as on its tile.
function openMenu(event: MouseEvent) {
	const point = contextMenuPoint(event)
	if (!settingsMenu.value || point === null) {
		return
	}
	event.preventDefault()
	void settingsMenu.value.openAt(point)
}
</script>

<style lang="scss" scoped>
.list-menu {
	transition: background-color $transition;
}

.project-is-collapsed {
	transform: rotate(-90deg);
}

.color-bubble-wrapper {
	position: relative;
	inline-size: 1rem;
	block-size: 1rem;
	display: flex;
	align-items: center;
	justify-content: flex-start;
	margin-inline-end: .25rem;
	flex-shrink: 0;

	.color-bubble, .icon {
		transition: all $transition;
		position: absolute;
		inline-size: 12px;
		margin: 0 !important;
		padding: 0 !important;
	}

	// Line up with the icons of the top menu, which start left of the color bubbles
	.saved-filter-icon {
		inline-size: 1rem;
		inset-inline-start: -.25rem;
	}
}

// The colour gem doubles as the drag handle; the grip glyph is for a checkout without art.
.drag-handle {
	opacity: 0;
	cursor: grab;
	transition: opacity $transition;
	position: absolute;
	inset: 0;
	display: flex;
	align-items: center;
	justify-content: center;

	&:active {
		cursor: grabbing;
	}
}

// A long zone name wraps onto a second line instead of being cut off.
.project-menu-title {
	min-inline-size: 0;
	overflow-wrap: anywhere;
}

@media (pointer: coarse) {
	.drag-handle {
		display: none !important;
	}

	.color-bubble {
		opacity: 1 !important;
	}
}

.navigation-item {
	position: relative;
	transition: background-color $transition, box-shadow $transition;
}

.navigation-item:has(*:focus-visible) {
	box-shadow: 0 0 0 1px hsla(var(--primary-hsl), 0.7);

	.menu-list-dropdown {
		opacity: 1;
	}
}

.navigation-item a:focus-visible {
	// The focus ring is already added to the navigation-item, so we don't need to add it again.
	box-shadow: none;
}

.is-drop-target {
	background-color: hsla(var(--primary-hsl), 0.15);

	.navigation-item {
		background-color: hsla(var(--primary-hsl), 0.1);
		box-shadow: inset 0 0 0 1px var(--primary);
	}
}
</style>
