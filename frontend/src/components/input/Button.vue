<template>
	<BaseButton
		class="button"
		:class="[
			variantClass,
			{
				'is-loading': showLoading,
				'has-no-shadow': !shadow || variant === 'tertiary',
				'is-danger': danger,
			}
		]"
		:disabled="disabled"
		:aria-disabled="loading || undefined"
		:style="{
			'--button-white-space': wrap ? 'break-spaces' : 'nowrap',
		}"
	>
		<template v-if="icon">
			<Icon
				v-if="!$slots.default"
				:icon="icon"
				:style="{color: iconColor}"
			/>
			<span
				v-else
				class="icon is-small"
			>
				<Icon
					:icon="icon"
					:style="{color: iconColor}"
				/>
			</span>
		</template>
		<span>
			<slot />
		</span>
	</BaseButton>
</template>

<script setup lang="ts">
import {computed, type PropType} from 'vue'
import BaseButton from '@/components/base/BaseButton.vue'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

export type ButtonTypes = 'primary' | 'secondary' | 'tertiary'

// Runtime prop declaration: with a type-only one, Vue casts absent boolean props
// to false, so `shadow` and `wrap` would default to false instead of true.
// Combining IconProp with withDefaults blows up the type checker (TS2590).
const props = defineProps({
	variant: {type: String as PropType<ButtonTypes>, default: 'primary'},
	icon: {type: [String, Array, Object] as PropType<IconProp>, default: undefined},
	iconColor: {type: String, default: undefined},
	loading: {type: Boolean, default: false},
	disabled: {type: Boolean, default: false},
	shadow: {type: Boolean, default: true},
	wrap: {type: Boolean, default: true},
	danger: {type: Boolean, default: false},
})

defineOptions({name: 'XButton'})

const VARIANT_CLASS_MAP: Record<ButtonTypes, string> = {
	primary: 'is-primary',
	secondary: 'is-outlined',
	tertiary: 'is-text is-inverted underline-none',
}

const variantClass = computed<string>(() => VARIANT_CLASS_MAP[props.variant])
const showLoading = useDelayedLoading(() => props.loading)
</script>

<style lang="scss" scoped>
// Every variant draws the red Classic panel button; `is-text` is a bare gold label,
// the way list and link style buttons look in the game.
.button {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	vertical-align: top;
	position: relative;
	cursor: pointer;
	text-align: center;
	white-space: var(--button-white-space);

	border-style: solid;
	border-color: transparent;
	border-width: wow-px(6) wow-px(10) wow-px(7);
	@include wow-button-texture('up');
	background: none;
	border-radius: 0;
	box-shadow: none;

	font-family: $wow-font;
	font-size: var(--wow-font-size);
	font-weight: 400;
	line-height: 1;
	@include wow-text-gold;
	block-size: auto;
	min-block-size: var(--wow-button-height);
	min-inline-size: wow-px(64);
	padding-inline: .5rem;
	gap: .35rem;

	[dir="rtl"] & {
		flex-direction: row-reverse;
	}

	// The additive red glow the game lays over a hovered button.
	&::before {
		content: '';
		position: absolute;
		inset: wow-px(-6) wow-px(-10) wow-px(-7);
		background: url('#{$wow-textures}/ui/button-highlight.png') center / 100% 100% no-repeat;
		mix-blend-mode: screen;
		opacity: 0;
		pointer-events: none;
	}

	&:hover,
	&:focus-visible {
		color: var(--wow-white);

		&::before {
			opacity: 1;
		}
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: 1px;
	}

	&.is-active,
	&:active {
		@include wow-button-texture('down');
		padding-block-start: 2px;
		padding-inline-start: calc(.5rem + 1px);
		padding-inline-end: calc(.5rem - 1px);
	}

	&[disabled],
	&[aria-disabled='true'],
	&.is-loading {
		@include wow-button-texture('disabled');
		color: var(--wow-gray);
		cursor: not-allowed;
		pointer-events: none;

		&::before {
			display: none;
		}
	}

	// The game has no spinners: a busy button greys out and waits.
	&.is-loading {
		cursor: progress;
	}

	.icon {
		margin: 0 !important;
		block-size: 1em;
		inline-size: 1em;
	}

	&.is-text {
		border: 0;
		border-image: none;
		min-inline-size: 0;
		padding: .25rem .5rem;

		&::before {
			display: none;
		}

		&:hover {
			color: var(--wow-white);
		}

		&.is-danger {
			color: var(--wow-red);

			&:hover {
				color: var(--wow-white);
			}
		}

		&[disabled],
		&[aria-disabled='true'],
		&.is-loading {
			color: var(--wow-gray);
		}
	}

	&.is-inverted {
		color: inherit;
	}

	@at-root .no-wow-assets & {
		border: 1px solid #8a6a2f;
		background: #5a0d0d;
		padding-block: .35rem;
	}
}

.underline-none {
	text-decoration: none !important;
}
</style>
