<template>
	<BaseButton
		v-shortcut="SHORTCUTS.toggleMenu"
		v-tooltip="$t('keyboardShortcuts.toggleMenu')"
		class="menu-show-button"
		:aria-label="menuActive ? $t('misc.hideMenu') : $t('misc.showMenu')"
		:aria-expanded="menuActive"
		:data-sound="menuActive ? 'quest-log-close' : 'quest-log-open'"
		@click="baseStore.toggleMenu()"
		@shortkey="() => baseStore.toggleMenu()"
	/>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import {SHORTCUTS} from '@/constants/shortcuts'
import {useBaseStore} from '@/stores/base'

import BaseButton from '@/components/base/BaseButton.vue'

const baseStore = useBaseStore()
const menuActive = computed(() => baseStore.menuActive)
</script>

<style lang="scss" scoped>
// The quest log button of the micro menu; it opens and closes the zone list.
.menu-show-button {
	inline-size: wow-px(26);
	block-size: wow-px(33);
	background: url('#{$wow-textures}/ui/micro-quest-up.png') center / 100% 100% no-repeat;

	&:active,
	&[aria-expanded='true'] {
		background-image: url('#{$wow-textures}/ui/micro-quest-down.png');
	}

	&:hover,
	&:focus-visible {
		filter: brightness(1.25);
	}

	@at-root .no-wow-assets & {
		border: 2px solid var(--wow-metal);
	}
}
</style>
