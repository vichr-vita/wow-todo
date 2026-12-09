<template>
	<BaseButton
		class="dropdown-item"
		:disabled="disabled"
		:class="{'is-disabled': disabled}"
		:role="choice === undefined ? 'menuitem' : 'menuitemradio'"
		:aria-checked="choice === undefined ? undefined : choice === 'checked'"
	>
		<span
			v-if="choice !== undefined"
			class="choice-check"
			:class="{'is-checked': choice === 'checked'}"
			aria-hidden="true"
		/>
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
		<span
			v-if="hint"
			class="item-hint"
		>{{ hint }}</span>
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
	// Makes the entry one choice of a set: 'checked' carries the game's dropdown check mark,
	// 'unchecked' keeps the room for it so the names line up.
	choice?: 'checked' | 'unchecked',
	// Grey text at the end of the entry, such as the weekday of a date.
	hint?: string,
}

defineProps<DropDownItemProps>()
</script>

<style scoped lang="scss">
.dropdown-item {
	@include wow-menu-item;

	&.is-active {
		color: var(--wow-gold);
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

// UIDropDownMenu's check: the gold tick in the top-left quarter of the radio-checks texture,
// with the same room kept free on the unchecked choices so the names line up.
.choice-check {
	flex-shrink: 0;
	inline-size: 1rem;
	block-size: 1rem;
	margin-inline: -.6rem .2rem;

	&.is-checked {
		background: url('#{$wow-textures}/common/ui-dropdownradiochecks.png') 0 0 / 200% 200% no-repeat;
	}
}

.item-hint {
	margin-inline-start: auto;
	padding-inline-start: 1.25rem;
	color: var(--wow-gray);
}

// A destructive entry is an ordinary white row in the game; the confirm popup is the warning.
.dropdown-item.has-text-danger {
	color: var(--wow-white) !important;
}
</style>
