<template>
	<div
		v-if="shouldShowMessage"
		class="add-to-home-screen"
		role="note"
	>
		<p>
			{{ $t('home.addToHomeScreen') }}
		</p>
		<XButton
			:shadow="false"
			data-sound="menu-close"
			@click="dismiss"
		>
			{{ $t('misc.okay') }}
		</XButton>
	</div>
</template>

<script lang="ts" setup>
// Offers to pin the quest log to a phone's home screen. It sits in the flow of the Overview, like
// a StaticPopup with its one red button, so it never covers a window's controls, and stays
// dismissed once the player has pressed Okay.
import {useLocalStorage} from '@vueuse/core'
import {computed} from 'vue'

import {useIsMobile} from '@/composables/useIsMobile'
import {useAuthStore} from '@/stores/auth'

const authStore = useAuthStore()
const isMobile = useIsMobile()

const hideMessage = useLocalStorage('hideAddToHomeScreenMessage', false)

const shouldShowMessage = computed(() => {
	if (!authStore.authenticated || !isMobile.value || hideMessage.value) {
		return false
	}

	return !(typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches)
})

function dismiss() {
	hideMessage.value = true
}
</script>

<style lang="scss" scoped>
.add-to-home-screen {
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
