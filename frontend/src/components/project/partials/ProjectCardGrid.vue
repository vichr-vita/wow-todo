<template>
	<ul class="project-grid">
		<li
			v-for="(item, index) in filteredProjects"
			:key="`project_${item.id}_${index}`"
			class="project-grid-item"
		>
			<ProjectCard :project="item" />
		</li>
	</ul>
</template>

<script lang="ts" setup>
import {computed} from 'vue'
import type {ProjectResponse} from '@/client/queries/projects'

import ProjectCard from './ProjectCard.vue'

const props = withDefaults(defineProps<{
	projects: ProjectResponse[],
	showArchived?: boolean,
	itemLimit?: boolean,
}>(), {
	showArchived: false,
	itemLimit: false,
})

const filteredProjects = computed(() => {
	return props.showArchived
		? props.projects
		: props.projects.filter(project => !project.is_archived)
})
</script>

<style lang="scss" scoped>
// As many plate columns as the frame has room for, so the same grid fills the
// zones page and the narrow recently visited column on the overview. The plates are
// wide enough that a two word zone name fits on one line.
.project-grid {
	margin: 0; // reset li
	padding: 0;
	list-style-type: none;
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr));
	grid-auto-rows: 6rem;
	gap: .5rem;

	@media screen and (min-width: $tablet) {
		grid-auto-rows: 8rem;
	}
}

.project-grid-item {
	display: grid;
	margin-block-start: 0; // remove padding coming form .content li + li
}
</style>
