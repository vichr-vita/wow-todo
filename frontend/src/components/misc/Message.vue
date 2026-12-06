<template>
	<div
		class="message-wrapper"
		:role="variant === 'danger' ? 'alert' : undefined"
	>
		<div
			class="message"
			:class="[variant, textAlignClass]"
		>
			<slot />
		</div>
	</div>
</template>

<script lang="ts" setup>
import {computed} from 'vue'

const props = withDefaults(defineProps<{
	variant?: 'info' | 'danger' | 'warning' | 'success',
	textAlign?: TextAlignVariant
}>(), {
	variant: 'info',
	textAlign: 'left',
})

const TEXT_ALIGN_MAP = {
	left: '',
	center: 'has-text-centered',
	right: 'has-text-end',
} as const

export type TextAlignVariant = keyof typeof TEXT_ALIGN_MAP

const textAlignClass = computed(() => TEXT_ALIGN_MAP[props.textAlign])
</script>

<style lang="scss" scoped>
// An inline notice inside a frame: a dark inset well with a thin stone rim. It uses the
// colour tokens, so on parchment it turns into ink on a faint darker patch.
.message-wrapper {
	background: var(--grey-100);
	color: var(--text);
}

.message {
	padding: .5rem .75rem;
	border: 1px solid var(--border);
	font-size: .9rem;
	line-height: 1.35;
}

.info {
	color: var(--text);
}

.danger {
	color: var(--danger-text);
	border-color: currentColor;
}

.warning {
	color: var(--warning);
}

.success {
	color: var(--success-text);
}
</style>
