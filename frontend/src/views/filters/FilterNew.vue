<template>
	<CreateEdit :title="$t('filters.create.title')">
		<p class="filter-description">
			{{ $t('filters.create.description') }}
		</p>
		<FormField
			id="Title"
			v-model="filter.title"
			v-focus
			:label="$t('filters.attributes.title')"
			:class="{ 'is-danger': !titleValid }"
			:disabled="showLoading"
			:placeholder="$t('filters.attributes.titlePlaceholder')"
			type="text"
			:error="titleValid ? null : $t('filters.create.titleRequired')"
			@focusout="markTitleTouched"
		/>
		<FormField :label="$t('filters.attributes.description')">
			<Editor
				id="description"
				:key="filter.id"
				v-model="filter.description"
				:class="{ 'disabled': showLoading}"
				:disabled="showLoading"
				:placeholder="$t('filters.attributes.descriptionPlaceholder')"
			/>
		</FormField>
		<FormField :label="$t('filters.title')">
			<Filters
				v-model="filter.filters"
				:class="{ 'disabled': showLoading}"
				:disabled="showLoading"
				class="has-no-shadow has-no-border"
				:has-footer="false"
				:change-immediately="true"
			/>
		</FormField>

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

import Editor from '@/components/input/AsyncEditor'
import CreateEdit from '@/components/misc/CreateEdit.vue'
import FormField from '@/components/input/FormField.vue'
import Filters from '@/components/project/partials/Filters.vue'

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

<style lang="scss" scoped>
.filter-description {
	margin-block-end: 1rem;
}
</style>
