<template>
	<div
		class="dropdown-submenu"
		role="none"
		@pointerenter="onPointerEnter"
		@pointerleave="cancelHoverOpen"
	>
		<BaseButton
			ref="trigger"
			class="dropdown-item submenu-trigger"
			:class="{'is-open': isOpen}"
			role="menuitem"
			aria-haspopup="menu"
			:aria-expanded="isOpen"
			@click="onClick"
			@keydown.right.prevent.stop="openSubmenu(true)"
		>
			<span class="submenu-label">{{ label }}</span>
			<span
				v-if="hint"
				class="submenu-hint"
			>{{ hint }}</span>
			<span
				class="submenu-arrow"
				aria-hidden="true"
			/>
		</BaseButton>
		<div
			v-if="isOpen"
			ref="panel"
			class="dropdown-content submenu-panel"
			role="menu"
			:aria-label="label"
			:style="panelStyle"
			@keydown.left.prevent.stop="closeSubmenu(true)"
			@keydown.esc.prevent.stop="closeSubmenu(true)"
		>
			<slot />
		</div>
	</div>
</template>

<script setup lang="ts">
// A menu entry that opens a nested menu to its side, like the "▸" entries of the game's
// right-click menus. It opens on hover, on click or tap, and on the Right arrow key, which
// also moves focus into it; Left closes it again. Use it inside a point-anchored Dropdown
// (a right-click menu): the panel is fixed-positioned, so a transformed ancestor would misplace it.
import {computed, inject, nextTick, onBeforeUnmount, ref} from 'vue'
import {computePosition, flip, offset, shift, size} from '@floating-ui/dom'

import BaseButton from '@/components/base/BaseButton.vue'
import {dropdownSubmenuKey} from './dropdownState'

defineProps<{
	label: string,
	// The current value, printed in grey before the arrow.
	hint?: string,
}>()

const activeSubmenu = inject(dropdownSubmenuKey, ref<symbol | null>(null))
const id = Symbol('submenu')
const isOpen = computed(() => activeSubmenu.value === id)

const trigger = ref<InstanceType<typeof BaseButton> | null>(null)
const panel = ref<HTMLElement | null>(null)
const position = ref({x: 0, y: 0, maxHeight: 0})
const panelStyle = computed(() => ({
	left: `${position.value.x}px`,
	top: `${position.value.y}px`,
	maxBlockSize: position.value.maxHeight > 0 ? `${position.value.maxHeight}px` : undefined,
}))

async function openSubmenu(focusFirst = false) {
	activeSubmenu.value = id
	await nextTick()
	const triggerEl = trigger.value?.$el as HTMLElement | undefined
	if (!triggerEl || !panel.value) {
		return
	}
	const padding = 8
	const {x, y} = await computePosition(triggerEl, panel.value, {
		placement: 'right-start',
		strategy: 'fixed',
		middleware: [
			// The panel's border overlaps the parent menu's, as the game's nested menus do.
			offset({mainAxis: 2, crossAxis: -6}),
			flip({fallbackPlacements: ['left-start'], padding}),
			shift({padding}),
			size({
				padding,
				apply({availableHeight}) {
					position.value.maxHeight = availableHeight
				},
			}),
		],
	})
	position.value = {...position.value, x, y}
	if (focusFirst) {
		panel.value.querySelector<HTMLElement>('.dropdown-item:not(.is-disabled)')?.focus()
	}
}

function closeSubmenu(focusTrigger = false) {
	if (activeSubmenu.value === id) {
		activeSubmenu.value = null
	}
	if (focusTrigger) {
		trigger.value?.focus()
	}
}

// A click opens or closes it; Enter and Space (a click with no pointer) also move focus in.
function onClick(event: MouseEvent) {
	if (isOpen.value) {
		closeSubmenu()
		return
	}
	void openSubmenu(event.detail === 0)
}

// Hover intent: the pointer has to rest on the entry briefly, so sweeping past it toward
// another submenu does not flash this one open.
let hoverTimer: ReturnType<typeof setTimeout> | undefined
function onPointerEnter(event: PointerEvent) {
	if (event.pointerType === 'mouse' && !isOpen.value) {
		hoverTimer = setTimeout(() => void openSubmenu(), 150)
	}
}

function cancelHoverOpen() {
	clearTimeout(hoverTimer)
}
onBeforeUnmount(cancelHoverOpen)
</script>

<style scoped lang="scss">
.submenu-trigger {
	@include wow-menu-item;
	gap: .75rem;

	&.is-open {
		background: url('#{$wow-textures}/questframe/ui-questtitlehighlight.png') center / 100% 100% no-repeat;
		background-blend-mode: screen;
	}
}

.submenu-hint {
	margin-inline-start: auto;
	padding-inline-start: .5rem;
	color: var(--wow-gray);
}

// The game's expand arrow: a small white triangle at the end of the entry.
.submenu-arrow {
	margin-inline-start: auto;
	flex-shrink: 0;
	inline-size: 0;
	block-size: 0;
	border-block: .3rem solid transparent;
	border-inline-start: .35rem solid currentColor;

	.submenu-hint + & {
		margin-inline-start: .25rem;
	}
}

.submenu-panel {
	@include wow-menu-panel;
	position: fixed;
	z-index: 21;
	min-inline-size: 10rem;
	overflow-y: auto;
}
</style>
