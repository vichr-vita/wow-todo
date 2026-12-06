<template>
	<div
		class="loader-container"
		:class="{
			'is-loading': isLoadingProject,
			'is-archived': currentProject.is_archived,
		}"
	>
		<h1 class="project-title-print">
			{{ getProjectTitle(currentProject) }}
		</h1>

		<div
			v-if="$slots.header"
			class="view-toolbar d-print-none"
		>
			<slot name="header" />
		</div>
		<CustomTransition name="fade">
			<Message
				v-if="currentProject.is_archived"
				variant="warning"
				class="mbe-4"
			>
				{{ $t('project.archivedMessage') }}
			</Message>
		</CustomTransition>

		<slot v-if="!isLoadingProject" />

		<ProjectViewTabs
			v-if="!ownTabs"
			class="view-tabs"
			:project-id
			:view-id
		/>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import Message from '@/components/misc/Message.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'
import ProjectViewTabs from '@/components/project/ProjectViewTabs.vue'

import {getProjectTitle} from '@/helpers/getProjectTitle'
import {useTitle} from '@/composables/useTitle'

import {useCurrentProject} from '@/composables/useCurrentProject'

import {normalizeProject} from '@/client/queries/projects'

defineProps<{
	isLoadingProject: boolean,
	projectId: number,
	viewId: number,
	// The view places <ProjectViewTabs> on its own frame.
	ownTabs?: boolean,
}>()

const {currentProject: queriedProject} = useCurrentProject()

const currentProject = computed(() => queriedProject.value ?? normalizeProject({id: 0}))
useTitle(() => currentProject.value?.id ? getProjectTitle(currentProject.value) : '')
</script>

<style lang="scss" scoped>
// Sort, filter and column buttons of a view, above its frame.
.view-toolbar {
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-end;
	align-items: center;
	gap: .5rem 1rem;
	margin-block-end: .5rem;
}

// The tabs hang from the bottom edge of the view's frame, tucked just under its border.
.view-tabs {
	position: relative;
	z-index: 0;
	margin-block: wow-px(-5) 1.5rem;
	padding-inline-start: wow-px(12);
}

// FIXME: this should be in notification and set via a prop
.is-archived .notification.is-warning {
	margin-block-end: 1rem;
}

.project-title-print {
	display: none;
	font-size: 1.75rem;
	text-align: center;
	margin-block-end: .5rem;

	@media print {
		display: block;
	}
}
</style>
