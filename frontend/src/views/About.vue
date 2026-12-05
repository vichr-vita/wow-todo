<!-- The About popup: a Classic StaticPopup with the version lines and one Okay button. -->
<template>
	<Modal @close="goBack()">
		<template #header>
			{{ $t('about.title') }}
		</template>
		<template #text>
			<p v-if="versionsEqual">
				{{ $t('about.version', {version: apiVersion}) }}
			</p>
			<template v-else>
				<p>{{ $t('about.frontendVersion', {version: frontendVersion}) }}</p>
				<p>{{ $t('about.apiVersion', {version: apiVersion}) }}</p>
			</template>
			<p v-if="proActive">
				{{ $t('about.proActive') }}
			</p>
		</template>
		<template #actions>
			<XButton
				variant="primary"
				@click="goBack()"
			>
				{{ $t('misc.okay') }}
			</XButton>
		</template>
	</Modal>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import {VERSION as frontendVersion} from '@/version.json'

import {useConfigStore} from '@/stores/config'
import {useGoBack} from '@/composables/useGoBack'

const configStore = useConfigStore()
const goBack = useGoBack()
const apiVersion = computed(() => configStore.version)
const versionsEqual = computed(() => apiVersion.value === frontendVersion)
const proActive = computed(() => configStore.enabled_pro_features.length > 0)
</script>
