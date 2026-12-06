<template>
	<BaseButton
		class="dropdown-item"
		:disabled="disabled"
		:class="{'is-disabled': disabled}"
	>
		<span
			v-if="icon"
			class="icon is-small"
			:class="iconClass"
		>
			<Icon :icon="icon" />
		</span>
		<span>
			<slot />
		</span>
	</BaseButton>
</template>

<script lang="ts" setup>
import BaseButton, {type BaseButtonProps} from '@/components/base//BaseButton.vue'
import Icon from '@/components/misc/Icon'
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

export interface DropDownItemProps extends /* @vue-ignore */ BaseButtonProps {
	icon?: IconProp,
	iconClass?: object | string,
	disabled?: boolean,
}

defineProps<DropDownItemProps>()
</script>

<style scoped lang="scss">
.dropdown-item {
	color: var(--wow-white);
	font-family: $wow-font;
	font-size: 0.875rem;
	line-height: 1.5;
	text-shadow: 1px 1px 0 #000000;
	padding: .1rem 1rem;
	position: relative;
	text-align: inherit;
	white-space: nowrap;
	inline-size: 100%;
	display: flex;
	align-items: center;
	justify-content: left !important;

	&.is-active {
		color: var(--wow-gold);
	}

	&:hover:not(.is-disabled) {
		background: url('#{$wow-textures}/questframe/ui-questtitlehighlight.png') center / 100% 100% no-repeat;
		background-blend-mode: screen;
	}

	&.is-disabled {
		color: var(--wow-gray);
		cursor: not-allowed;
	}
}

// Classic menus are text only. The icon stays for a checkout without the extracted art.
.icon {
	display: none;
	padding-inline-end: .5rem;
	color: var(--wow-gold);

	@at-root .no-wow-assets & {
		display: inline-flex;
	}
}

// A destructive entry is an ordinary white row in the game; the confirm popup is the warning.
.dropdown-item.has-text-danger {
	color: var(--wow-white) !important;
}
</style>
