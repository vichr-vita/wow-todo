<!--
	The new zone prompt: a Classic StaticPopup with one edit box, like the guild name
	prompt. A zone created from another zone's menu becomes its child; parent, colour
	and the rest are set afterwards in the zone's edit dialog.
-->
<template>
	<Modal
		escape-sound="menu-close"
		@close="goBack()"
		@submit="createProject()"
	>
		<template #header>
			<label for="new-zone-title">{{ $t('project.create.prompt') }}</label>
		</template>
		<template #text>
			<input
				id="new-zone-title"
				v-model="project.title"
				v-focus
				class="input zone-title"
				type="text"
				name="projectTitle"
				maxlength="250"
				:disabled="isSubmitting"
				:aria-invalid="showError && project.title === ''"
				@keyup.enter="createProject()"
			>
			<p
				v-if="showError && project.title === ''"
				class="zone-title-error"
			>
				{{ $t('project.create.addTitleRequired') }}
			</p>
		</template>
		<template #actions>
			<XButton
				v-cy="'modalPrimary'"
				variant="primary"
				:disabled="isSubmitting"
				@click="createProject()"
			>
				{{ $t('misc.accept') }}
			</XButton>
			<XButton
				variant="secondary"
				data-sound="menu-close"
				@click="goBack()"
			>
				{{ $t('misc.cancel') }}
			</XButton>
		</template>
	</Modal>
</template>

<script setup lang="ts">
import {ref, reactive, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRouter} from 'vue-router'
import {useSessionStorage} from '@vueuse/core'

import {useTitle} from '@/composables/useTitle'
import {useProjects} from '@/composables/useProjects'
import {useGoBack} from '@/composables/useGoBack'
import {playSound} from '@/helpers/wowSound'
import {createProjectDraft, useCreateProjectMutation, type ProjectResponse} from '@/client/queries/projects'

const props = defineProps<{
	parentProjectId?: number,
}>()

const {t} = useI18n({useScope: 'global'})
const router = useRouter()
const goBack = useGoBack()
const createMutation = useCreateProjectMutation()

useTitle(() => t('project.create.header'))

const showError = ref(false)
const project = reactive(createProjectDraft())
// The typed name outlives an Escape or Cancel, so reopening the popup shows it again.
const titleDraft = useSessionStorage('wow-new-zone-draft', '')
project.title = titleDraft.value
watch(() => project.title, title => titleDraft.value = title)
const projectList = useProjects()
const parentProject = ref<ProjectResponse | null>(null)
const isSubmitting = ref(false)

watch(
	() => props.parentProjectId,
	() => parentProject.value = projectList.projects[props.parentProjectId ?? 0],
	{immediate: true},
)

async function createProject() {
	if (project.title === '') {
		showError.value = true
		return
	}
	showError.value = false

	if (isSubmitting.value) {
		return
	}

	isSubmitting.value = true

	if (parentProject.value) {
		project.parent_project_id = parentProject.value.id
	}

	try {
		const created = await createMutation.mutateAsync(project)
		titleDraft.value = ''
		playSound('quest-log-open')
		await router.push({name: 'project.index', params: {projectId: created.id}})
	} finally {
		isSubmitting.value = false
	}
}
</script>

<style lang="scss" scoped>
.zone-title {
	inline-size: min(100%, 16rem);
	text-align: start;
}

.zone-title-error {
	margin-block-start: .35rem;
	color: var(--wow-red);
}
</style>
