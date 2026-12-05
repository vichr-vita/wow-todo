<template>
	<div
		ref="container"
		class="datepicker-with-range-container"
	>
		<Popup
			:open="open"
			placement="bottom-start"
			:anchor="anchor ?? container"
			sheet-on-mobile
			:sheet-title="sheetTitle"
			@update:open="isOpen => $emit('update:open', isOpen)"
		>
			<template #trigger="{toggle}">
				<slot
					name="trigger"
					:toggle="toggle"
				/>
			</template>
			<template #content="{isOpen}">
				<div
					class="datepicker-with-range"
					:class="{'is-open': isOpen}"
				>
					<div class="selections">
						<BaseButton
							v-for="selection in selections"
							:key="selection.key"
							:class="{'is-active': selection.active}"
							data-sound="click"
							@click="selection.onSelect()"
						>
							{{ selection.label }}
						</BaseButton>
					</div>
					<div class="calendar-container input-group">
						<slot />

						<p>
							{{ $t('input.datemathHelp.canuse') }}
						</p>

						<BaseButton
							class="has-text-primary"
							@click="showHowItWorks = true"
						>
							{{ $t('input.datemathHelp.learnhow') }}
						</BaseButton>

						<Modal
							:enabled="showHowItWorks"
							:overflow="true"
							variant="hint-modal"
							@close="() => showHowItWorks = false"
						>
							<DatemathHelp />
						</Modal>
					</div>
				</div>
			</template>
		</Popup>
	</div>
</template>

<script lang="ts" setup>
import {ref} from 'vue'

import Popup from '@/components/misc/Popup.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import DatemathHelp from '@/components/date/DatemathHelp.vue'

interface DatepickerSelection {
	key: string
	label: string
	active: boolean
	onSelect: () => void
}

withDefaults(defineProps<{
	selections: DatepickerSelection[]
	sheetTitle: string
	open?: boolean
	anchor?: HTMLElement | null
}>(), {
	open: false,
	anchor: null,
})

defineEmits<{
	'update:open': [open: boolean],
}>()

defineSlots<{
	trigger(props: {toggle: () => boolean}): void
	default(): void
}>()

// Fallback anchor: the wrapper only ever wraps the trigger, so it is the same box.
const container = ref<HTMLElement | null>(null)

const showHowItWorks = ref(false)
</script>

<style lang="scss" scoped>
.datepicker-with-range-container {
	position: relative;
}

// A Classic tooltip box holding the preset list on the left and the calendar on the right.
:deep(.popup) {
	@include wow-tooltip;
	background: rgba(10, 10, 22, .97) padding-box;
	color: var(--wow-white);

	&.is-open {
		inline-size: 560px;
		max-inline-size: calc(100vw - 2rem);
	}
}

.datepicker-with-range {
	display: flex;
	inline-size: 100%;
}

.calendar-container {
	inline-size: 70%;
	border-inline-start: 1px solid rgba(107, 100, 87, .6);
	padding: .75rem 1rem;
	font-size: .9rem;
	@include wow-text-highlight;

	:deep(.label),
	:deep(.input) {
		font-size: .9rem;
	}

	.has-text-primary {
		color: var(--wow-gold) !important;

		&:hover {
			color: var(--wow-white) !important;
		}
	}
}

// The presets are list rows: white names, the highlight bar on hover and on the active preset.
.selections {
	inline-size: 30%;
	display: flex;
	flex-direction: column;
	padding: .5rem .25rem;
	overflow-y: auto;
	max-block-size: 30rem;

	button {
		display: block;
		inline-size: 100%;
		text-align: start;
		padding: .375rem .75rem;
		font-family: $wow-font;
		font-size: .9rem;
		@include wow-text-highlight;
		background: transparent;
		border: 0;
		cursor: pointer;

		&:hover {
			// The game tints this grey texture with the row's colour; multiply does the same here.
			background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat var(--wow-gold);
			background-blend-mode: multiply;
		}

		&.is-active {
			background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;
		}
	}
}

.bottom-sheet .datepicker-with-range {
	flex-direction: column;
}

// On phones the presets wrap into rows of small red panel buttons, all in view.
.bottom-sheet .selections {
	flex-direction: row;
	flex-wrap: wrap;
	inline-size: 100%;
	max-block-size: none;
	gap: .375rem;
	padding: .75rem 1rem;
	overflow: visible;
	border-block-end: 1px solid rgba(107, 100, 87, .6);

	button {
		inline-size: auto;
		flex-shrink: 0;
		min-block-size: var(--wow-button-height);
		padding: 0 .375rem;
		border-style: solid;
		border-color: transparent;
		border-width: wow-px(6) wow-px(10) wow-px(7);
		@include wow-button-texture('up');
		color: var(--wow-gold);
		white-space: nowrap;

		&:hover {
			background: none;
			color: var(--wow-white);
		}

		&.is-active {
			@include wow-button-texture('down');
			background: none;
			color: var(--wow-white);
		}
	}
}

.bottom-sheet .calendar-container {
	inline-size: 100%;
	border-inline-start: 0;
}
</style>
