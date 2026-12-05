<template>
	<div class="home">
		<h1
			v-if="salutation"
			class="zone-text"
		>
			{{ salutation }}
		</h1>

		<Message
			v-if="deletionScheduledAt !== null"
			variant="danger"
			class="home-block mbe-4"
		>
			{{
				$t('user.deletion.scheduled', {
					date: formatDisplayDate(deletionScheduledAt),
					dateSince: formatDateSince(deletionScheduledAt),
				})
			}}
			<RouterLink :to="{name: 'user.settings.deletion'}">
				{{ $t('user.deletion.scheduledCancel') }}
			</RouterLink>
		</Message>
		<AddTask
			class="home-block"
			@tasksAdded="updateTaskKey"
		/>
		<div class="home-block import-hint">
			<ImportHint v-if="tasksLoaded" />
		</div>
		<div class="home-windows">
			<ShowTasks
				v-if="projectList.hasProjects"
				:key="showTasksKey"
				:label-ids="labelIds"
				class="show-tasks"
				@tasksLoaded="tasksLoaded = true"
				@clearLabelFilter="handleClearLabelFilter"
			/>
			<QuestLogFrame
				v-if="authStore.settings.frontend_settings.show_last_viewed !== false && projectHistory.length > 0"
				:title="$t('home.lastViewed')"
				portrait="/wow/textures/icons/inv_misc_map_01.png"
				class="recent-zones"
			>
				<ProjectCardGrid
					v-cy="'projectCardGrid'"
					:projects="projectHistory"
				/>
			</QuestLogFrame>
		</div>
	</div>
</template>

<script lang="ts" setup>
import {ref, computed, watch} from 'vue'
import {useRoute, useRouter} from 'vue-router'

import Message from '@/components/misc/Message.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import ShowTasks from '@/views/tasks/ShowTasks.vue'
import ProjectCardGrid from '@/components/project/partials/ProjectCardGrid.vue'
import AddTask from '@/components/tasks/AddTask.vue'
import ImportHint from '@/components/home/ImportHint.vue'

import {getHistory} from '@/modules/projectHistory'
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import {parseQuickAddPrefill, QUICK_ADD_PREFILL_PARAMS} from '@/helpers/quickAddPrefill'
import {formatDateSince, formatDisplayDate} from '@/helpers/time/formatDate'
import {useDaytimeSalutation} from '@/composables/useDaytimeSalutation'

import {useProjects} from '@/composables/useProjects'
import {useAuthStore} from '@/stores/auth'
import {useBaseStore} from '@/stores/base'

const salutation = useDaytimeSalutation()

const authStore = useAuthStore()
const projectList = useProjects()
const route = useRoute()
const router = useRouter()
const baseStore = useBaseStore()

watch(() => route.query, query => {
	const prefill = parseQuickAddPrefill(query)
	if (prefill === null) {
		return
	}
	baseStore.setQuickActionsActive(true, prefill)
	// Stripped so a reload doesn't open the dialog again.
	const rest = {...query}
	QUICK_ADD_PREFILL_PARAMS.forEach(param => delete rest[param])
	router.replace({name: 'home', query: rest})
}, {immediate: true})

const projectHistory = computed(() => {
	// If we don't check this, it tries to load the project background right after logging out	
	if(!authStore.authenticated) {
		return []
	}
	
	return getHistory()
		.map(l => projectList.projects[l.id])
		.filter(l => Boolean(l))
})

const tasksLoaded = ref(false)

const deletionScheduledAt = computed(() => parseDateOrNull(authStore.info?.deletion_scheduled_at))

// Extract label IDs from query parameter
const labelIds = computed(() => {
	const labelsParam = route.query.labels
	if (!labelsParam) {
		return undefined
	}
	return Array.isArray(labelsParam) ? labelsParam.filter((id): id is string => id !== null) : [labelsParam]
})

// This is to reload the tasks list after adding a new task through the global task add.
// FIXME: Should use pinia (somehow?)
const showTasksKey = ref(0)

function updateTaskKey() {
	showTasksKey.value++
}

function handleClearLabelFilter() {
	const query = {...route.query}
	delete query.labels
	router.push({
		name: route.name as string,
		query,
	})
}
</script>

<style scoped lang="scss">
.home {
	display: flex;
	flex-direction: column;
	align-items: center;
}

.home-block {
	inline-size: 100%;
	max-inline-size: 60rem;
}

// The quest log and the recently visited zones stand side by side on wide screens,
// like two windows open in the game.
.home-windows {
	display: grid;
	grid-template-columns: minmax(0, 1fr);
	align-items: start;
	gap: 0 1rem;
	inline-size: 100%;
	max-inline-size: 60rem;
	margin-block-start: wow-px(16);

	@media screen and (min-width: $widescreen) {
		&:has(.recent-zones) {
			grid-template-columns: minmax(0, 1fr) 17rem;
			max-inline-size: 80rem;
		}
	}
}

// Fill the grid cell; auto margins would shrink the frame to its content.
.home-windows .show-tasks {
	max-inline-size: none;
	margin-inline: 0;
}

// Centre screen zone text, like "Discovered: Darnassus".
.zone-text {
	margin: wow-px(12) 0 wow-px(20);
	color: var(--wow-gold);
	font-family: $wow-font;
	font-size: clamp(1.75rem, 4vw, 2.6rem);
	font-weight: 400;
	line-height: 1.15;
	text-align: center;
	text-shadow: 0 0 6px #000000, 2px 2px 3px #000000, -1px -1px 2px #000000;
	text-wrap: balance;
}

.import-hint:empty {
	display: none;
}

.import-hint {
	margin-block: .5rem 1rem;
	text-align: center;
}
</style>
