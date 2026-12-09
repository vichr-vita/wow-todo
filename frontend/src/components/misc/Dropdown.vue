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
					role="menu"
					:aria-labelledby="title ? titleId : undefined"
					@click="closeAfterNavigation"
					@pointerover="closeSubmenuOnSiblingHover"
				>
					<div
						v-if="title"
						:id="titleId"
						class="dropdown-title"
						role="presentation"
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
import {ref, nextTick, watch, computed, provide, onBeforeUnmount, useId, type PropType} from 'vue'
import {onClickOutside} from '@vueuse/core'
import {computePosition, autoPlacement, flip, offset, shift, size} from '@floating-ui/dom'
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

import CustomTransition from '@/components/misc/CustomTransition.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import {playSound, type WowSound} from '@/helpers/wowSound'
import type {MenuPoint} from '@/helpers/contextMenu'
import {dropdownSubmenuKey, openMenu} from './dropdownState'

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
	'close': [event: PointerEvent],
	'openChange': [isOpen: boolean],
}>()

defineSlots<{
	'trigger': (props: {
		close: () => void,
		toggleOpen: () => void, 
		open: boolean
	}) => void,
	'default': (props: {close: () => void}) => void
}>()

const titleId = useId()
const initialMount = ref(false)
const open = ref(false)

const dropdown = ref<HTMLElement>()
const dropdownMenu = ref<HTMLElement>()
const dropdownPosition = ref({x: 0, y: 0})
const dropdownMenuOffset = computed(() => 4)

// A right-click menu opens at the pointer instead of under its trigger.
const anchorPoint = ref<MenuPoint | null>(null)
// The element that had focus before the menu opened from a right click, to return to on close.
let returnFocus: HTMLElement | null = null
const activeSubmenu = ref<symbol | null>(null)
provide(dropdownSubmenuKey, activeSubmenu)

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
	// The menu panel mounts with the first open, so wait for it before measuring.
	await nextTick()
	if (!dropdown.value || !dropdownMenu.value) {
		return
	}

	const padding = {top: fixedNavbarBottom(dropdown.value) + 8, right: 8, bottom: 8, left: 8}

	const point = anchorPoint.value
	const {x, y} = point === null
		? await computePosition(dropdown.value, dropdownMenu.value, {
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
		: await positionAtPoint(point, dropdownMenu.value, padding)

	dropdownPosition.value = {x, y}
}

// Like a native right-click menu, a point-anchored menu hangs from the cursor, opens upward or
// leftward where it would run off the screen, and slides back on screen when neither side fits.
function positionAtPoint(point: MenuPoint, menu: HTMLElement, padding: {top: number, right: number, bottom: number, left: number}) {
	menu.style.setProperty('--dropdown-max-height', `${window.innerHeight - padding.top - padding.bottom}px`)
	return computePosition({getBoundingClientRect: () => new DOMRect(point.x, point.y, 0, 0)}, menu, {
		placement: 'bottom-start',
		strategy: 'absolute',
		middleware: [
			flip({fallbackPlacements: ['top-start', 'bottom-end', 'top-end'], padding}),
			shift({padding, crossAxis: true}),
		],
	})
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
	anchorPoint.value = null
	returnFocus = null
	open.value = !open.value
}

// Opens the menu at a point, for a right click or the Menu key, and puts focus on its first
// entry so the arrow keys work straight away.
async function openAt(point: MenuPoint) {
	returnFocus = document.activeElement instanceof HTMLElement && !dropdown.value?.contains(document.activeElement)
		? document.activeElement
		: null
	if (props.toggleSound) {
		playSound(props.toggleSound)
	}
	initialMount.value = true
	anchorPoint.value = point
	activeSubmenu.value = null
	if (open.value) {
		await updatePosition()
	}
	open.value = true
	await nextTick()
	menuItems(dropdownMenu.value?.querySelector<HTMLElement>('.dropdown-content') ?? null)[0]?.focus({preventScroll: true})
}

// The entries of one menu panel, without those of a submenu nested in it.
function menuItems(panel: Element | null): HTMLElement[] {
	if (!panel) {
		return []
	}
	return [...panel.querySelectorAll<HTMLElement>('.dropdown-item:not(.is-disabled):not([disabled])')]
		.filter(item => item.closest('.dropdown-content') === panel)
}

// Up and Down walk the entries of the panel that has focus, wrapping at the ends, as in a native menu.
function moveFocus(e: KeyboardEvent) {
	const active = document.activeElement
	const insideMenu = active instanceof HTMLElement && dropdownMenu.value?.contains(active)
	if (insideMenu && active.matches('input, textarea, [contenteditable="true"]')) {
		return
	}
	const panel = insideMenu
		? active.closest('.dropdown-content')
		: dropdownMenu.value?.querySelector('.dropdown-content') ?? null
	const items = menuItems(panel)
	if (items.length === 0) {
		return
	}
	const index = insideMenu ? items.indexOf(active) : -1
	const next = {
		ArrowDown: (index + 1) % items.length,
		ArrowUp: index <= 0 ? items.length - 1 : index - 1,
		Home: 0,
		End: items.length - 1,
	}[e.key]
	if (next === undefined) {
		return
	}
	e.preventDefault()
	items[next]?.focus()
}

function onKeydown(e: KeyboardEvent) {
	if (!open.value) {
		return
	}
	// A right-click menu closes on Tab, as native menus do, and focus goes back where it was.
	if (e.key === 'Tab' && anchorPoint.value !== null) {
		e.preventDefault()
		close()
		return
	}
	if (e.key !== 'Escape') {
		moveFocus(e)
		return
	}
	// preventDefault cancels a wrapping native <dialog>'s Escape close request.
	e.preventDefault()
	e.stopPropagation()
	playSound('menu-close')
	close()
	if (returnFocus === null) {
		focusTrigger()
	}
}

// Hover intent: an open submenu survives the pointer crossing other entries on its way there,
// and closes only once the pointer rests on another entry of the parent menu.
let submenuCloseTimer: ReturnType<typeof setTimeout> | undefined
function closeSubmenuOnSiblingHover(event: PointerEvent) {
	const target = event.target as Element
	if (target.closest('.dropdown-submenu')) {
		clearTimeout(submenuCloseTimer)
		return
	}
	if (target.closest('.dropdown-item') && activeSubmenu.value !== null) {
		clearTimeout(submenuCloseTimer)
		submenuCloseTimer = setTimeout(() => { activeSubmenu.value = null }, 300)
	}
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
defineExpose({show: () => { open.value = true }, close, openAt})

// One menu at a time: opening a menu closes whichever other menu is open, unless it holds this one.
const closeThis = () => close()

watch(open, (isOpen) => {
	emit('openChange', isOpen)
	if (isOpen) {
		const other = openMenu.current
		if (other !== null && other.close !== closeThis && !other.element?.contains(dropdown.value ?? null)) {
			other.close()
		}
		openMenu.current = {close: closeThis, element: dropdown.value}
		updatePosition()
		return
	}
	if (openMenu.current?.close === closeThis) {
		openMenu.current = null
	}
	activeSubmenu.value = null
	const focusWasInMenu = document.activeElement === document.body
		|| (document.activeElement !== null && dropdownMenu.value?.contains(document.activeElement))
	if (returnFocus !== null && focusWasInMenu && returnFocus.isConnected) {
		returnFocus.focus({preventScroll: true})
	}
	returnFocus = null
})

onBeforeUnmount(() => {
	clearTimeout(submenuCloseTimer)
	if (openMenu.current?.close === closeThis) {
		openMenu.current = null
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
	@include wow-menu-panel;
	max-block-size: var(--dropdown-max-height, none);
	overflow-y: auto;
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
