<template>
	<CreateEdit
		v-model:loading="loadingModel"
		:title="$t('filters.edit.title')"
		primary-icon=""
		:primary-label="$t('misc.save')"
		:primary-disabled="Boolean(loadError) || loadingModel"
		:tertiary="$t('misc.delete')"
		wide
		@primary="save"
		@tertiary="$router.push({ name: 'filter.settings.delete', params: { projectId } })"
	>
		<ErrorMessage v-if="loadError" />
		<form
			v-else
			@submit.prevent="save()"
		>
			<SavedFilterFields
				v-model="filter"
				:title-valid="titleValid"
				:disabled="loadingModel"
				@titleFocusout="markTitleTouched"
			/>
			<fieldset
				v-if="canSaveIcon"
				class="wow-options-box"
			>
				<legend>{{ $t('project.edit.icon') }}</legend>
				<ProjectIconPicker v-model="icon" />
			</fieldset>
			<button
				type="submit"
				class="is-hidden"
				tabindex="-1"
			/>
		</form>
	</CreateEdit>
</template>

<script setup lang="ts">
import {computed, nextTick, ref, watch} from 'vue'

import CreateEdit from '@/components/misc/CreateEdit.vue'
import SavedFilterFields from './SavedFilterFields.vue'
import ErrorMessage from '@/components/misc/Error.vue'
import ProjectIconPicker from '@/components/input/ProjectIconPicker.vue'

import {useIsAlive} from '@/composables/useIsAlive'
import {useGoBack} from '@/composables/useGoBack'
import {useSavedFilter} from '@/composables/useSavedFilter'
import {useProjectIcon, useSaveProjectIcon} from '@/composables/useProjectIcon'
import {getSavedFilterIdFromProjectId} from '@/client/queries/projects'
import {useUpdateSavedFilterMutation} from '@/client/queries/savedFilters'

const props = defineProps<{
	projectId: number,
}>()

const goBack = useGoBack()

const alive = useIsAlive()

const {
	validate,
	filter,
	isLoading,
	error: loadError,
	titleValid,
	markTitleTouched,
} = useSavedFilter(() => props.projectId)
const updateMutation = useUpdateSavedFilterMutation(({id}) =>
	alive.value && getSavedFilterIdFromProjectId(props.projectId) === id,
)

// The sidebar shows a saved filter under its pseudo project id, so the icon is keyed by that.
const savedIcon = useProjectIcon(() => props.projectId)
const {canSave: canSaveIcon, saveProjectIcon} = useSaveProjectIcon()
const icon = ref<string | null>(null)
watch(() => props.projectId, () => {
	icon.value = savedIcon.value ?? null
}, {immediate: true})

// CreateEdit latches loading on click; the prop must toggle back on early return.
const isSubmitting = ref(false)
const loadingModel = computed({
	get: () => isLoading.value || isSubmitting.value,
	set(value: boolean) {
		isSubmitting.value = value
	},
})

async function save() {
	// The hidden submit button bypasses CreateEdit's own click latch.
	if (isSubmitting.value) {
		return
	}

	const id = props.projectId
	isSubmitting.value = true
	let saved
	try {
		const payload = validate()
		if (!payload) {
			await nextTick()
			return
		}
		saved = await updateMutation.mutateAsync({id: filter.value.id, ...payload}).catch(() => undefined)
		if (saved && canSaveIcon.value && icon.value !== (savedIcon.value ?? null)) {
			await saveProjectIcon(id, icon.value)
		}
	} finally {
		isSubmitting.value = false
	}
	// The route param can change on this same instance, so a stale save must not navigate.
	if (!alive.value || props.projectId !== id) {
		return
	}
	if (saved) {
		goBack()
	}
}
</script>
