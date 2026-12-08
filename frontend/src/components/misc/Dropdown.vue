<template>
	<div
		ref="dropdown"
		class="dropdown"
		@pointerenter="initialMount = true"
		@keydown="onKeydown"
	>
		<slot
			name="trigger"
			:close="close"
			:toggle-open="toggleOpen"
			:open="open"
		>
			<BaseButton
				class="dropdown-trigger wow-menu-button"
				:aria-label="triggerLabel"
				:aria-expanded="open"
				@click="toggleOpen"
			>
				<Icon
					:icon="triggerIcon"
					class="icon"
				/>
			</BaseButton>
		</slot>

		<CustomTransition name="fade">
			<div
				v-if="initialMount || open"
				v-show="open"
				ref="dropdownMenu"
				class="dropdown-menu"
				:class="{'is-open': open}"
				:style="dropdownMenuStyle"
			>
				<div
					class="dropdown-content"
					@click="closeAfterNavigation"
				>
					<div
						v-if="title"
						class="dropdown-title"
					>
						{{ title }}
					</div>
					<slot :close="close" />
				</div>
			</div>
		</CustomTransition>
	</div>
</template>

<script setup lang="ts">
import {ref, nextTick, watch, computed, type PropType} from 'vue'
import {onClickOutside} from '@vueuse/core'
import {computePosition, autoPlacement, offset, shift, size} from '@floating-ui/dom'
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

import CustomTransition from '@/components/misc/CustomTransition.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import {playSound, type WowSound} from '@/helpers/wowSound'

const props = defineProps({
	triggerIcon: {type: [String, Array, Object] as PropType<IconProp>, default: 'ellipsis-h'},
	triggerLabel: {type: String, default: undefined},
	// Printed in gold as the first row, like the unit name on top of a right-click menu.
	title: {type: String, default: undefined},
	// Played when the trigger toggles the menu: the check button click of the game's
	// UIDropDownMenu. null leaves the trigger's sound to the trigger. Escape always plays
	// menu-close, as it does for every other popup.
	toggleSound: {type: String as PropType<WowSound | null>, default: 'click'},
})

const emit = defineEmits<{
	'close': [event: PointerEvent]
}>()

defineSlots<{
	'trigger': (props: {
		close: () => void,
		toggleOpen: () => void, 
		open: boolean
	}) => void,
	'default': (props: {close: () => void}) => void
}>()

const initialMount = ref(false)
const open = ref(false)

const dropdown = ref<HTMLElement>()
const dropdownMenu = ref<HTMLElement>()
const dropdownPosition = ref({x: 0, y: 0})
const dropdownMenuOffset = computed(() => 4)

function close() {
	open.value = false
}

// Menus in a dialog render in the top layer, above the navbar.
function fixedNavbarBottom(trigger: HTMLElement): number {
	const navbar = document.querySelector<HTMLElement>('.navbar')
	if (!navbar || trigger.closest('dialog[open]') || getComputedStyle(navbar).position !== 'fixed') {
		return 0
	}
	return navbar.getBoundingClientRect().bottom
}

async function updatePosition() {
	if (!dropdown.value || !dropdownMenu.value) {
		return
	}

	await nextTick()

	const padding = {top: fixedNavbarBottom(dropdown.value) + 8, right: 8, bottom: 8, left: 8}

	const {x, y} = await computePosition(dropdown.value, dropdownMenu.value, {
		placement: 'bottom-end',
		strategy: 'absolute',
		middleware: [
			offset(dropdownMenuOffset.value),
			autoPlacement({
				allowedPlacements: ['bottom-end', 'top-end', 'bottom-start', 'top-start'],
				padding,
			}),
			shift({padding}),
			size({
				padding,
				// Set synchronously so floating-ui re-measures the capped menu before placing it.
				apply({availableHeight, elements}) {
					elements.floating.style.setProperty('--dropdown-max-height', `${availableHeight}px`)
				},
			}),
		],
	})

	dropdownPosition.value = {x, y}
}

const dropdownMenuStyle = computed(() => ({
	left: `${dropdownPosition.value.x}px`,
	top: `${dropdownPosition.value.y}px`,
	'--hover-offset': `${dropdownMenuOffset.value}px`,
}))

function toggleOpen() {
	if (props.toggleSound) {
		playSound(props.toggleSound)
	}
	open.value = !open.value
}

function onKeydown(e: KeyboardEvent) {
	if (e.key !== 'Escape' || !open.value) {
		return
	}
	// preventDefault cancels a wrapping native <dialog>'s Escape close request.
	e.preventDefault()
	e.stopPropagation()
	playSound('menu-close')
	close()
	focusTrigger()
}

// An entry that leads somewhere else (a page or a popup route) closes the menu, so it
// does not stay open behind what it opened.
function closeAfterNavigation(event: MouseEvent) {
	if ((event.target as Element).closest('a[href]')) {
		close()
	}
}

// Return focus to the trigger, which is the first focusable element that lives
// outside the popup menu.
function focusTrigger() {
	const focusables = dropdown.value?.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex]')
	for (const el of focusables ?? []) {
		if (!el.closest('.dropdown-menu')) {
			el.focus()
			return
		}
	}
}

// Lets a parent open the menu from somewhere other than its trigger, such as a tap on a chat line,
// or close it without a sound, such as when the page changes beneath it.
defineExpose({show: () => { open.value = true }, close})

watch(open, (isOpen) => {
	if (isOpen) {
		updatePosition()
	}
})

onClickOutside(dropdown, (e) => {
	if (!open.value) {
		return
	}
	close()
	emit('close', e)
})
</script>

<style lang="scss" scoped>
.dropdown {
	display: inline-flex;
	position: relative;
}

.dropdown-menu::before {
  content: "";
  position: absolute;
  inset: calc(var(--hover-offset) * -1);
}

.dropdown-menu {
	min-inline-size: 12rem;
	position: absolute;
	z-index: 20;
	display: block;
}

// Drop-down menus use the tooltip box, like the game's right-click menus.
.dropdown-content {
	@include wow-tooltip;
	// Opaque, so the frame behind the menu does not show through its entries.
	background: #09090e padding-box;
	max-block-size: var(--dropdown-max-height, none);
	overflow-y: auto;
	padding-block: .35rem;
}

.dropdown-title {
	@include wow-text-gold;
	padding: .1rem 1rem .2rem;
	font-family: $wow-font;
	font-size: 0.875rem;
	line-height: 1.5;
	overflow-wrap: anywhere;
}

.dropdown-content :deep(.dropdown-divider) {
	background-color: rgba(107, 100, 87, .6);
	border: none;
	display: block;
	block-size: 1px;
	margin: 0.35rem 0;
}
</style>
