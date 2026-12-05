<template>
	<div
		v-cy="'projects-list'"
		class="loader-container"
		:class="{'is-loading': loading}"
	>
		<QuestLogFrame
			:title="$t('project.projects')"
			heading-level="h1"
			portrait="/wow/textures/icons/inv_misc_map_01.png"
		>
			<template #controls>
				<FancyCheckbox
					v-model="showArchived"
					v-cy="'show-archived-check'"
				>
					{{ $t('project.showArchived') }}
				</FancyCheckbox>
			</template>

			<ProjectCardGrid
				v-if="projects.length > 0"
				:projects="projects"
				:show-archived="showArchived"
			/>
			<p
				v-else-if="!projectList.isLoading"
				class="no-zones"
			>
				{{ $t('project.noZones') }}
			</p>

			<template #footer>
				<XButton
					v-cy="'new-project'"
					:to="{name: 'project.create'}"
					icon="plus"
				>
					{{ $t('project.create.header') }}
				</XButton>
				<XButton
					:to="{name: 'filters.create'}"
					icon="filter"
				>
					{{ $t('filters.create.title') }}
				</XButton>
			</template>
		</QuestLogFrame>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'

import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import ProjectCardGrid from '@/components/project/partials/ProjectCardGrid.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'

import {useTitle} from '@/composables/useTitle'
import {useStorage} from '@vueuse/core'

import {useProjects} from '@/composables/useProjects'
import {useDelayedLoading} from '@/composables/useDelayedLoading'

const {t} = useI18n()
const projectList = useProjects()

useTitle(() => t('project.title'))
const showArchived = useStorage('showArchived', false)

const loading = useDelayedLoading(() => projectList.isLoading)
const projects = computed(() => {
	return showArchived.value
		? projectList.projectsArray
		: projectList.projectsArray.filter(({is_archived}) => !is_archived)
})
</script>

<style lang="scss" scoped>
.no-zones {
	padding-block: wow-px(24);
	color: var(--wow-white);
	text-align: center;
	text-shadow: 1px 1px 0 #000000;
}
</style>
