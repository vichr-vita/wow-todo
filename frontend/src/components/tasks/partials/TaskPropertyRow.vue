<template>
	<div
		v-if="canWrite || isSet"
		class="property"
		:class="[`property-${name}`, {'is-set': isSet}]"
	>
		<dt :id="`task-property-${name}-label`">
			<Icon :icon="icon" />
			{{ label }}
		</dt>
		<dd>
			<slot />
			<BaseButton
				v-if="removeLabel && isSet && canWrite"
				v-tooltip="removeLabel"
				class="remove"
				:aria-label="removeLabel"
				@click="emit('remove')"
			/>
		</dd>
		<slot name="editor" />
	</div>
</template>

<script setup lang="ts">
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

import BaseButton from '@/components/base/BaseButton.vue'

defineProps<{
	name: string,
	icon: IconProp,
	label: string,
	isSet: boolean,
	canWrite: boolean,
	removeLabel?: string,
}>()

const emit = defineEmits<{
	remove: [],
}>()
</script>

<style lang="scss" scoped>
// A line of the details page: the gold label and its white value, like the character sheet.
.property {
	display: grid;
	grid-template-columns: minmax(5.5rem, 7rem) 1fr;
	column-gap: .5rem;
	align-items: start;
	padding-block: .2rem;

	dt {
		@include wow-text-gold;
		display: flex;
		align-items: center;
		// Line up the label with the value's first line, whose control has its own vertical padding.
		min-block-size: 2rem;
		font-weight: 400;

		svg {
			display: none;
		}
	}

	dd {
		min-inline-size: 0;
		margin: 0;
		display: flex;
		align-items: center;
		gap: .25rem;

		// Not :slotted(*), which skips FormSelect's fragment root.
		> :deep(*) {
			min-inline-size: 0;
		}
	}

	@container task-sidebar (inline-size < 19rem) {
		grid-template-columns: 1fr;

		dt {
			min-block-size: 1.5rem;
		}
	}

	// The small red close button that clears a value.
	.remove {
		flex: 0 0 auto;
		inline-size: wow-px(13);
		block-size: wow-px(13);
		margin-inline: .25rem;
		background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

		&:active {
			background-image: url('#{$wow-textures}/ui/close-down.png');
		}

		@at-root .no-wow-assets &::before {
			content: '×';
		}
	}

	:deep(.reminders .remove) {
		color: var(--wow-header);
		line-height: 1;
		padding: .25rem;
		transition: opacity $transition, color $transition;

		&:hover,
		&:focus-visible {
			color: var(--danger);
		}
	}

	@media (hover: hover) {
		.remove,
		:deep(.reminders .remove),
		:deep(.remove-assignee) {
			opacity: 0;
		}

		&:hover,
		&:focus-within {
			.remove,
			:deep(.reminders .remove),
			:deep(.remove-assignee) {
				opacity: 1;
			}
		}
	}

	@media print {
		.remove {
			display: none;
		}
	}
}
</style>
