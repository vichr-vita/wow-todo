<!-- Offers the importers on the overview while the account has no quests yet. -->
<script lang="ts" setup>
import {computed} from 'vue'
import {useConfigStore} from '@/stores/config'
import {useBaseStore} from '@/stores/base'
import {useTasks} from '@/composables/useTasks'
const configStore = useConfigStore()
const baseStore = useBaseStore()
const migratorsEnabled = computed(() => configStore.available_migrators?.length > 0)
const query = useTasks({params: {per_page: 1}}, {enabled: () => migratorsEnabled.value && !baseStore.hasTasks})
const loading = query.isFetching
const show = computed(() => migratorsEnabled.value
	&& !baseStore.hasTasks
	&& query.isSuccess.value
	&& query.tasks.value.length === 0)
</script>

<template>
	<div
		v-if="show && !loading"
		class="import-hint"
	>
		<p>
			{{ $t('home.project.importText') }}
		</p>
		<XButton
			:to="{ name: 'migrate.start' }"
			:shadow="false"
		>
			{{ $t('home.project.import') }}
		</XButton>
	</div>
</template>

<style lang="scss" scoped>
// Shown like a StaticPopup: centred white text over its one red button.
.import-hint {
	@include wow-dialog;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: .75rem;
	padding: wow-px(6) wow-px(12);
	color: var(--wow-white);
	text-align: center;
	text-shadow: 1px 1px 0 #000000;

	p {
		margin: 0;
	}
}
</style>
