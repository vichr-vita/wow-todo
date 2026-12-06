<!-- One attribute of a quest as an item button of the reward list: the Classic icon in its
     slot and, on the dark name plate beside it, the gold label over the value. The value is
     the attribute's own control, so a click on it edits in place or opens its popup. -->
<template>
	<div
		v-if="canWrite || isSet"
		class="property"
		:class="[`property-${name}`, {'is-set': isSet}]"
		:style="{'--slot-icon': `url('/wow/textures/icons/${art}.png')`}"
	>
		<dt :id="`task-property-${name}-label`">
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
import BaseButton from '@/components/base/BaseButton.vue'

defineProps<{
	name: string,
	// File name of the Classic icon in /wow/textures/icons, without its extension.
	art: string,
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
.property {
	--slot-size: #{wow-px(39)};

	position: relative;
	isolation: isolate;
	display: grid;
	grid-template-columns: var(--slot-size) minmax(0, 1fr);
	grid-template-rows: auto 1fr;
	column-gap: wow-px(3);
	align-content: start;
	min-block-size: var(--slot-size);

	// The slot being edited rises above its neighbours, so its menu opens over them.
	&:focus-within {
		z-index: 5;
	}

	// The icon in its slot.
	&::before {
		content: '';
		grid-row: 1 / span 2;
		inline-size: var(--slot-size);
		block-size: var(--slot-size);
		box-sizing: border-box;
		border: 1px solid #000000;
		box-shadow: 0 0 0 1px rgba(107, 100, 87, .9);
		background: var(--slot-icon) center / 100% 100% no-repeat #17120d;
	}

	// The name plate behind the label and the value.
	&::after {
		content: '';
		position: absolute;
		z-index: -1;
		inset: 0;
		inset-inline-start: calc(var(--slot-size) + #{wow-px(3)});
		border-style: solid;
		border-color: transparent;
		border-width: wow-px(4);
		border-image: url('#{$wow-textures}/ui/item-name-frame.png') 6 fill stretch;
		pointer-events: none;

		@at-root .no-wow-assets & {
			border: 1px solid var(--wow-metal);
			background: rgba(0, 0, 0, .7);
		}
	}

	&:hover::before,
	&:focus-within::before {
		filter: brightness(1.25);
	}

	dt {
		@include wow-text-gold;
		grid-column: 2;
		padding: wow-px(3) wow-px(8) 0;
		font-size: .85em;
		font-weight: 400;
		line-height: 1.15;
	}

	dd {
		grid-column: 2;
		min-inline-size: 0;
		margin: 0;
		padding: 0 wow-px(4) wow-px(3);
		display: flex;
		align-items: center;
		gap: .25rem;

		// Not :slotted(*), which skips FormSelect's fragment root.
		> :deep(*) {
			min-inline-size: 0;
		}
	}

	// The small red close button that clears a value, in the corner of the name plate.
	.remove {
		position: absolute;
		inset-block-start: wow-px(5);
		inset-inline-end: wow-px(6);
		inline-size: wow-px(13);
		block-size: wow-px(13);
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
