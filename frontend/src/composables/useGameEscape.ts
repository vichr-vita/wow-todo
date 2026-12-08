import {useEventListener} from '@vueuse/core'
import {useRoute, useRouter} from 'vue-router'

import {playSound} from '@/helpers/wowSound'
import {closeWindow} from '@/router/windowOpener'

// Marks the close box that Escape presses for the page's frame (`data-escape-close`).
export const ESCAPE_CLOSE_ATTRIBUTE = 'data-escape-close'
// Marks a popup that is neither a dialog nor a popover and closes itself on Escape, such as Mail.
export const ESCAPE_POPUP_ATTRIBUTE = 'data-escape-popup'

function isVisible(element: Element) {
	return element.checkVisibility()
}

function openPopupOrDialog() {
	if (document.querySelector('dialog[open]') || lastVisible(`[${ESCAPE_POPUP_ATTRIBUTE}]`)) {
		return true
	}
	try {
		if (document.querySelector(':popover-open')) {
			return true
		}
	} catch {
		// Browsers without the Popover API know no :popover-open; Popup.vue closes itself there.
	}
	return false
}

function lastVisible(selector: string) {
	return [...document.querySelectorAll<HTMLElement>(selector)].filter(isVisible).at(-1)
}

// Escape as in the game, for the signed-in layout (ContentAuth). A dialog, popover, marked popup or menu
// handles its own Escape. A text field takes Escape first: an editor saves and leaves edit mode, a plain field
// with text loses focus and keeps it. Otherwise Escape closes the topmost window through its own close box, a page
// without one returns to the window it was opened over (the Overview when entered directly), and with no window
// open (a plain Overview, without a filter) Escape opens the Main Menu.
export function useGameEscape() {
	const route = useRoute()
	const router = useRouter()

	// Read before any handler runs: the browser closes a dialog or popover on this very
	// keydown, and that Escape must not also close the window beneath it.
	let popupWasOpen = false
	useEventListener(window, 'keydown', (event: KeyboardEvent) => {
		if (event.key === 'Escape') {
			popupWasOpen = openPopupOrDialog()
		}
	}, {capture: true})

	useEventListener(window, 'keydown', (event: KeyboardEvent) => {
		if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented || popupWasOpen) {
			return
		}

		const target = event.target instanceof HTMLElement ? event.target : null
		if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
			const isPlainField = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement
			if (isPlainField) {
				target.blur()
			}
			// An empty field, such as the quest log's focused "Accept a new quest" box, has
			// nothing to cancel, so this Escape goes on to close the window.
			if (!isPlainField || target.value !== '') {
				return
			}
		}

		// A menu whose trigger lost focus still closes on Escape, through its own handler. A menu fading out
		// after closing is still visible but ignores Escape, so forwarding to it would loop back here forever.
		const openMenu = lastVisible('.dropdown-menu.is-open')?.closest('.dropdown')
		if (openMenu) {
			openMenu.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}))
			return
		}

		event.preventDefault()

		const closeBox = lastVisible('.menu-hide-button') ?? lastVisible(`[${ESCAPE_CLOSE_ATTRIBUTE}]`)
		if (closeBox) {
			closeBox.click()
			return
		}

		// A filtered Overview (a tag's quests, `/?labels=1`) is a window opened over another one, not the bottom.
		if (route.name !== 'home' || Object.keys(route.query).length > 0) {
			playSound('window-close')
			closeWindow(router)
			return
		}

		const mainMenu = document.querySelector<HTMLElement>('.game-menu .player-frame')
		mainMenu?.click()
		mainMenu?.focus()
	})
}
