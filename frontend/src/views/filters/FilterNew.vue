<template>
	<CreateEdit
		:title="$t('filters.create.title')"
		wide
	>
		<SavedFilterFields
			v-model="filter"
			:intro="$t('filters.create.description')"
			:title-valid="titleValid"
			:disabled="showLoading"
			@titleFocusout="markTitleTouched"
		/>

		<template #footer>
			<XButton
				:loading="isLoading"
				:disabled="showLoading || !titleValid"
				@click="create()"
			>
				{{ $t('filters.create.action') }}
			</XButton>
			<XButton
				variant="secondary"
				@click="goBack()"
			>
				{{ $t('misc.cancel') }}
			</XButton>
		</template>
	</CreateEdit>
</template>

<script setup lang="ts">
import {useRouter} from 'vue-router'

import CreateEdit from '@/components/misc/CreateEdit.vue'
import SavedFilterFields from './SavedFilterFields.vue'

import {getProjectIdFromSavedFilterId} from '@/client/queries/projects'
import {useIsAlive} from '@/composables/useIsAlive'
import {useGoBack} from '@/composables/useGoBack'
import {useSavedFilterDraft} from '@/composables/useSavedFilter'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {useCreateSavedFilterMutation} from '@/client/queries/savedFilters'

const router = useRouter()
const goBack = useGoBack()

const alive = useIsAlive()

const {
	filter,
	validate,
	titleValid,
	markTitleTouched,
} = useSavedFilterDraft()
const createMutation = useCreateSavedFilterMutation(() => alive.value)
const isLoading = createMutation.isPending
const showLoading = useDelayedLoading(isLoading)

async function create() {
	if (isLoading.value) {
		return
	}
	const payload = validate()
	if (!payload) {
		return
	}
	const created = await createMutation.mutateAsync(payload).catch(() => undefined)
	if (!alive.value) {
		return
	}
	if (created) {
		await router.push({
			name: 'project.index',
			params: {projectId: getProjectIdFromSavedFilterId(created.id)},
		})
	}
}
</script>
