<template>
	<BaseCheckbox
		class="fancy-checkbox"
		:class="{
			'is-disabled': disabled,
			'is-block': isBlock,
		}"
		:disabled="disabled"
		:model-value="modelValue"
		:aria-label="ariaLabel"
		@update:modelValue="value => emit('update:modelValue', value)"
	>
		<span class="fancy-checkbox__icon" />
		<span
			v-if="$slots.default"
			class="fancy-checkbox__content"
		>
			<slot />
		</span>
	</BaseCheckbox>
</template>

<script setup lang="ts">
import BaseCheckbox from '@/components/base/BaseCheckbox.vue'

withDefaults(defineProps<{
	modelValue: boolean,
	disabled?: boolean,
	isBlock?: boolean,
	ariaLabel?: string,
}>(), {
	disabled: false,
	isBlock: false,
	ariaLabel: undefined,
})

const emit = defineEmits<{
	'update:modelValue': [value: boolean]
}>()
</script>

<style lang="scss" scoped>
// The Classic check button: the stone box with the big yellow tick.
.fancy-checkbox {
	display: inline-flex;
	align-items: center;
	vertical-align: middle;

	&.is-block {
		display: flex;
		margin: .5rem .2rem;
	}
}

// Check button labels are gold, like the labels of the interface options.
.fancy-checkbox__content {
	color: var(--wow-gold);
	font-size: 0.85rem;
	padding-inline-start: .5rem;
}

.fancy-checkbox__icon {
	flex: 0 0 auto;
	display: inline-block;
	inline-size: 22px;
	block-size: 19px;
	background: url('#{$wow-textures}/ui/checkbox.png') center / 100% 100% no-repeat;

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
	}
}

.fancy-checkbox input:checked + .fancy-checkbox__icon {
	background-image: url('#{$wow-textures}/ui/checkbox-check.png'), url('#{$wow-textures}/ui/checkbox.png');

	@at-root .no-wow-assets & {
		background: var(--wow-gold);
	}
}

.fancy-checkbox:hover input:not(:disabled) + .fancy-checkbox__icon {
	filter: brightness(1.3);
}

.fancy-checkbox.is-disabled .fancy-checkbox__icon {
	filter: grayscale(1) brightness(.8);
}

.fancy-checkbox input:focus-visible + .fancy-checkbox__icon {
	@include focus-ring;
}
</style>
