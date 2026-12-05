import {useEventListener} from '@vueuse/core'
import {useRoute, useRouter} from 'vue-router'

import {playSound} from '@/helpers/wowSound'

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
// without one returns to the Overview, and with no window open Escape opens the Main Menu.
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

		// A field takes this Escape: it loses focus and keeps its text, like a chat edit box. An editor that saves
		// on Escape (the description) stops the event itself; this one covers the rest, such as the comment box.
		const target = event.target instanceof HTMLElement ? event.target : null
		const field = target?.closest<HTMLElement>('input, textarea, select, [contenteditable="true"]')
		if (field) {
			field.blur()
			// An empty field, such as the quest log's focused "Accept a new quest" box, has
			// nothing to cancel, so this Escape goes on to close the window.
			const text = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement
				? field.value
				: field.textContent ?? ''
			if (text.trim() !== '') {
				return
			}
		}

		// A menu whose trigger lost focus still closes on Escape, through its own handler.
		const openMenu = lastVisible('.dropdown-menu')?.closest('.dropdown')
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

		if (route.name !== 'home') {
			playSound('window-close')
			router.push({name: 'home'})
			return
		}

		const mainMenu = document.querySelector<HTMLElement>('.game-menu .player-frame')
		mainMenu?.click()
		mainMenu?.focus()
	})
}
