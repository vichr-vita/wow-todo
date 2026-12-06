<template>
	<QuestLogFrame
		:title="$t('trash.title')"
		heading-level="h1"
		portrait="/wow/textures/icons/inv_crate_01.png"
		class="trash-frame"
	>
		<template #controls>
			<SwitchView
				is="nav"
				:aria-label="$t('trash.tabs.label')"
			>
				<BaseButton
					class="switch-view-button"
					:class="{'is-active': route.name === 'trash.tasks'}"
					:to="{name: 'trash.tasks'}"
				>
					{{ $t('quickActions.tasks') }}
				</BaseButton>
				<BaseButton
					class="switch-view-button"
					:class="{'is-active': route.name === 'trash.projects'}"
					:to="{name: 'trash.projects'}"
				>
					{{ $t('quickActions.projects') }}
				</BaseButton>
			</SwitchView>
		</template>

		<RouterView />

		<template #footer>
			<!-- Each tab teleports its own actions here -->
			<div
				id="trash-actions"
				class="trash-actions"
			/>
		</template>
	</QuestLogFrame>
</template>

<script setup lang="ts">
import {useRoute} from 'vue-router'
import {useI18n} from 'vue-i18n'

import BaseButton from '@/components/base/BaseButton.vue'
import SwitchView from '@/components/misc/SwitchView.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import {useTitle} from '@/composables/useTitle'

const route = useRoute()
const {t} = useI18n({useScope: 'global'})
useTitle(() => t('trash.title'))
</script>

<style lang="scss" scoped>
.trash-frame {
	margin-inline: auto;
	max-inline-size: 60rem;
}

.trash-actions {
	margin-inline-start: auto;
}
</style>
