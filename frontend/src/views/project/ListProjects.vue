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
				v-if="zones.length > 0"
				:projects="zones"
				:show-archived="showArchived"
			/>
			<p
				v-else-if="!projectList.isLoading"
				class="no-zones"
			>
				{{ $t('project.noZones') }}
			</p>

			<section
				v-if="savedLists.length > 0"
				class="saved-lists"
				aria-labelledby="saved-lists-header"
			>
				<h2
					id="saved-lists-header"
					class="saved-lists-header"
				>
					{{ $t('filters.savedFilters') }}
				</h2>
				<ul class="saved-list-grid">
					<li
						v-for="list in savedLists"
						:key="list.id"
					>
						<ProjectCard
							:project="list"
							variant="item"
						/>
					</li>
				</ul>
			</section>

			<template #footer>
				<XButton
					v-cy="'new-project'"
					:to="{name: 'project.create'}"
					data-sound="menu-open"
				>
					{{ $t('project.create.header') }}
				</XButton>
				<XButton
					:to="{name: 'filters.create'}"
					data-sound="menu-open"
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
import ProjectCard from '@/components/project/partials/ProjectCard.vue'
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
// Real zones get painted tiles; Tracked and the saved filters (negative ids) are lists,
// not places, so they sit apart as item buttons with Tracked first.
const zones = computed(() => projects.value.filter(({id}) => id > 0))
const savedLists = computed(() => projects.value
	.filter(({id}) => id < 0)
	.sort((a, b) => b.id - a.id))
</script>

<style lang="scss" scoped>
.saved-lists {
	margin-block-start: wow-px(14);
}

.saved-lists-header {
	@include wow-text-gold;
	margin: 0 0 wow-px(6);
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	font-weight: 400;
}

.saved-list-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr));
	gap: wow-px(6) wow-px(10);
	margin: 0;
	padding: 0;
	list-style: none;
}

.no-zones {
	padding-block: wow-px(24);
	color: var(--wow-white);
	text-align: center;
	text-shadow: 1px 1px 0 #000000;
}
</style>
