import type {RouteLocationNormalized, RouteLocationRaw, Router} from 'vue-router'

import {AUTH_ROUTE_NAMES} from '@/constants/authRouteNames'

// The history entry a window was opened over, kept in that window's own history state so it
// survives reloads and Back/Forward. position is vue-router's index of the entry in the tab's history.
export interface WindowOpener {
	path: string
	position: number
}

const STATE_KEY = 'windowOpener'

// A window is a page's top route record, so the Options categories, the Trash tabs, a zone's
// views, switching zones and changing a page's query all stay in the window that was opened.
function windowOf(route: RouteLocationNormalized) {
	return route.matched[0]?.path ?? route.path
}

function isInAppRoute(route: RouteLocationNormalized) {
	return route.matched.length > 0 && !AUTH_ROUTE_NAMES.has(String(route.name))
}

function historyPosition(state: Record<string, unknown> | null) {
	return typeof state?.position === 'number' ? state.position : 0
}

// The opener of the window shown now, null when it was entered directly (a new tab, a bookmark, a reload of the first page).
export function currentWindowOpener(): WindowOpener | null {
	return (window.history.state?.[STATE_KEY] as WindowOpener | null | undefined) ?? null
}

// Installed once on the app router: records on every new history entry which window it was opened over.
// A Back or Forward lands on an entry that already has its opener, and a replace keeps the entry's opener.
export function trackWindowOpeners(router: Router) {
	let shown: {opener: WindowOpener | null, position: number} | null = null

	router.afterEach((to, from, failure) => {
		if (failure) {
			return
		}

		const state = window.history.state as Record<string, unknown> | null
		const position = historyPosition(state)
		let opener: WindowOpener | null
		if (state !== null && STATE_KEY in state) {
			opener = state[STATE_KEY] as WindowOpener | null
		} else {
			if (shown === null || !isInAppRoute(from)) {
				opener = null
			} else if (windowOf(to) === windowOf(from)) {
				opener = shown.opener
			} else {
				opener = {path: from.fullPath, position: shown.position}
			}
			window.history.replaceState({...state, [STATE_KEY]: opener}, '')
		}
		shown = {opener, position}
	})
}

let appMovedHistory = false

// True once after closeWindow went back through history itself. It lets a popstate listener tell that move
// from the browser's own Back button.
export function consumeAppHistoryMove(): boolean {
	const moved = appMovedHistory
	appMovedHistory = false
	return moved
}

// Closes the window shown now, as its close box or Escape does: back through history to the window underneath
// it, so Back does not reopen it. A window entered directly (a new tab, a bookmark, a reload of the first page)
// has nothing behind it to go back to, so it is replaced by `fallback`, the Overview unless the caller names a
// closer window such as a quest's zone.
export function closeWindow(router: Router, fallback: RouteLocationRaw = {name: 'home'}) {
	const opener = currentWindowOpener()
	const steps = opener === null ? 0 : opener.position - historyPosition(window.history.state)
	if (steps < 0) {
		appMovedHistory = true
		router.go(steps)
		return Promise.resolve()
	}
	return replaceWindow(router, opener?.path ?? fallback)
}

// Shows another window in place of the one shown now, in the same history entry. The entry drops the closed
// window's opener and backdrop, so the next Escape goes on to the Overview instead of back to the closed window.
export function replaceWindow(router: Router, to: RouteLocationRaw) {
	const location = typeof to === 'string' ? {path: to} : to
	return router.replace({...location, state: {[STATE_KEY]: null, backdropView: undefined}})
}
