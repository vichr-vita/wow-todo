// System lines (toasts) go away by themselves. Notification.vue closes a plain one after
// 3 or 10 seconds and one with an action such as [Undo] after 10 seconds, and holds the
// timer only while the pointer or the focus is on it.
import {always} from '@antithesishq/bombadil'
import {extract} from '@antithesishq/bombadil/browser'
import {TOAST} from '../models.ts'

// The longest a line may stay once nobody holds it. The extractor measures in the page,
// because a blocking action can keep Bombadil from looking for several seconds.
const STALE_AFTER_MILLIS = 15_000

type ToastClock = {
	// When each toast was first seen, or last seen held, by its id.
	__bombadilToastClock?: Record<string, number>
}

// The ids of the toasts that have been on screen, not held, for longer than STALE_AFTER_MILLIS.
const staleToasts = extract(state => {
	const window = state.window as Window & ToastClock
	const previous = window.__bombadilToastClock ?? {}
	const clock: Record<string, number> = {}
	const stale: string[] = []
	const now = Date.now()
	for (const toast of state.document.querySelectorAll<HTMLElement>(TOAST)) {
		const id = toast.dataset.id ?? ''
		const held = toast.matches(':hover') || toast.contains(state.document.activeElement)
		clock[id] = held ? now : previous[id] ?? now
		if (now - clock[id] > STALE_AFTER_MILLIS) {
			stale.push(id)
		}
	}
	window.__bombadilToastClock = clock
	return stale
})

export const toastsDisappear = always(() => staleToasts.current.length === 0)
