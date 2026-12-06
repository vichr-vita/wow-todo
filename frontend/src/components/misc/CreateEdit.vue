<!--
	The create and edit dialog behind the new zone, tag, guild and saved filter pages:
	a Classic options dialog with the title on the header plaque and Okay / Cancel style
	buttons along the bottom. With `scrollBody` the dialog stops at the window's height on
	wide screens and its body scrolls inside the frame behind the Classic scroll bar, like
	the mail and options frames, for content taller than the window.
-->
<template>
	<Modal
		:overflow="true"
		:wide="wide"
		:aria-label="title"
		@close="closeWindow()"
	>
		<div
			class="options-dialog has-text-start"
			:class="{'is-wide': wide}"
		>
			<h2 class="options-dialog__header">
				{{ title }}
			</h2>
			<div
				class="options-dialog__body loader-container"
				:class="{'is-loading': showLoading}"
			>
				<WowScrollArea
					v-if="scrollsInFrame"
					class="options-dialog__scroll"
				>
					<slot />
				</WowScrollArea>
				<slot v-else />
			</div>

			<footer class="options-dialog__footer">
				<slot name="footer">
					<XButton
						v-if="tertiary !== ''"
						variant="secondary"
						class="options-dialog__tertiary"
						@click.prevent.stop="$emit('tertiary', $event)"
					>
						{{ tertiary }}
					</XButton>
					<XButton
						v-if="hasPrimaryAction"
						variant="primary"
						:icon="primaryIcon || undefined"
						:disabled="isBusy"
						:loading="currentLoading"
						@click.prevent.stop="primary"
					>
						{{ primaryLabel || $t('misc.create') }}
					</XButton>
					<XButton
						variant="secondary"
						@click.prevent.stop="closeWindow()"
					>
						{{ $t('misc.cancel') }}
					</XButton>
				</slot>
			</footer>
		</div>
	</Modal>
</template>

<script setup lang="ts">
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

import {computed, ref, toRef, watch, type PropType} from 'vue'

import {useGoBack} from '@/composables/useGoBack'
import {useIsMobile} from '@/composables/useIsMobile'
import WowScrollArea from '@/components/quest-log/WowScrollArea.vue'
import {playSound} from '@/helpers/wowSound'
import {useDelayedLoading} from '@/composables/useDelayedLoading'

const props = defineProps({
	title: {type: String, required: true},
	primaryLabel: {type: String, default: ''},
	primaryIcon: {type: [String, Array, Object] as PropType<IconProp | ''>, default: 'plus'},
	primaryDisabled: {type: Boolean, default: false},
	hasPrimaryAction: {type: Boolean, default: true},
	tertiary: {type: String, default: ''},
	wide: {type: Boolean, default: false},
	scrollBody: {type: Boolean, default: false},
	loading: {type: Boolean, default: undefined},
})

const emit = defineEmits<{
	'create': [event: MouseEvent],
	'primary': [event: MouseEvent],
	'tertiary': [event: MouseEvent],
	'update:loading': [value: boolean],
}>()

const goBack = useGoBack()

// On a phone the dialog grows with its content and the page scrolls instead.
const isMobile = useIsMobile()
const scrollsInFrame = computed(() => props.scrollBody && !isMobile.value)

// The close box, Escape and Cancel leave the dialog with the game's window close sound.
function closeWindow() {
	playSound('window-close')
	goBack()
}

const loadingProp = toRef(props, 'loading')
const currentLoading = ref(false)

watch(
	loadingProp,
	(value) => {
		if (value !== undefined) {
			currentLoading.value = value
		}
	},
	{immediate: true},
)

const showLoading = useDelayedLoading(currentLoading)

const isBusy = computed(() => props.primaryDisabled || currentLoading.value)

function setLoading(value: boolean) {
	currentLoading.value = value
	emit('update:loading', value)
}

function primary(event: MouseEvent) {
	if (isBusy.value) {
		return
	}

	emit('create', event)
	emit('primary', event)
	setLoading(true)
}
</script>

<style lang="scss" scoped>
// Positions in art pixels: the plaque sits on the top border, like the
// "Interface Options" header.
.options-dialog {
	@include wow-dialog;
	position: relative;
	display: flex;
	flex-direction: column;
	min-inline-size: min(26rem, 100%);
	padding: wow-px(30) wow-px(12) wow-px(10);
	color: var(--wow-white);

	:deep(.label) {
		@include wow-text-gold;
	}

	// Edit boxes are glue edit boxes; a search box keeps one rim around its tags and input.
	:deep(.input:not(.multiselect .input, textarea)),
	:deep(.multiselect .input-wrapper) {
		@include wow-edit-box;
	}

	:deep(.multiselect .input-wrapper .input) {
		border: 0;
		border-image: none;
		background: none;
		box-shadow: none;
	}
}

.options-dialog__header {
	@include wow-text-gold;
	position: absolute;
	inset-block-start: wow-px(-11);
	inset-inline-start: 50%;
	max-inline-size: calc(100% - 2rem);
	margin: 0;
	padding: 0 wow-px(8);
	border-style: solid;
	border-color: transparent;
	border-width: wow-px(9) wow-px(12);
	border-image: url('#{$wow-textures}/ui/dialog-header.png') 24 28 fill stretch;
	white-space: nowrap;
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	font-weight: 400;
	line-height: 1.3;
	text-align: center;
	transform: translateX(-50%);

	[dir="rtl"] & {
		transform: translateX(50%);
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
		background: var(--wow-surface);
	}
}

.options-dialog__body {
	padding: wow-px(4) wow-px(6);
}

// The header plaque sticks out above the dialog, so the dialog itself cannot scroll;
// its body does, between the plaque and the button row.
.options-dialog__scroll {
	--bar-gap: #{wow-px(6)};
	max-block-size: calc(100dvh - 10rem);

	:deep(.wow-scroll__viewport) {
		overscroll-behavior: contain;
	}
}

// Okay and Cancel in the bottom right, an extra action at the left like Defaults.
.options-dialog__footer {
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-end;
	gap: .5rem;
	padding: wow-px(8) wow-px(4) 0;
}

.options-dialog__tertiary {
	margin-inline-end: auto;
}

// Selects in these dialogs are the game's drop-down menus, as in the Options frame.
.options-dialog :deep(.select:not(.is-multiple) select) {
	@include wow-dropdown-box;
}

.options-dialog :deep(.select:not(.is-multiple, .is-loading)::after) {
	@include wow-dropdown-arrow;
}

.options-dialog :deep(.select:active::after) {
	background-image: url('#{$wow-textures}/chatframe/ui-chaticon-scrolldown-down.png');
}
</style>
