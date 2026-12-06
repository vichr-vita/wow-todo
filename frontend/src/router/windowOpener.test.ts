import {describe, it, expect, beforeEach} from 'vitest'
import {createRouter, createWebHistory, type Router} from 'vue-router'

import {closeWindow, trackWindowOpeners} from './windowOpener'

const Page = {template: '<div/>'}

async function startAt(path: string) {
	window.history.replaceState(null, '', path)
	const router = createRouter({
		history: createWebHistory(),
		routes: [
			{path: '/', name: 'home', component: Page},
			{path: '/zones/:id', component: Page},
			{path: '/settings', component: Page, children: [
				{path: 'general', component: Page},
				{path: 'avatar', component: Page},
			]},
		],
	})
	trackWindowOpeners(router)
	await router.push(path)
	await router.isReady()
	return router
}

// router.go moves through history asynchronously and resolves nothing, so wait for the route to change.
async function closeAndSettle(router: Router) {
	const before = router.currentRoute.value.fullPath
	await closeWindow(router)
	await new Promise<void>(resolve => {
		const stop = router.afterEach(() => { stop(); resolve() })
		if (router.currentRoute.value.fullPath !== before) { stop(); resolve() }
	})
	return router.currentRoute.value.fullPath
}

describe('closeWindow', () => {
	beforeEach(() => window.history.replaceState(null, '', '/'))

	it('returns to the window a page was opened over', async () => {
		const router = await startAt('/zones/1')
		await router.push('/settings/general')
		expect(await closeAndSettle(router)).toBe('/zones/1')
	})

	it('skips the pages of the same window', async () => {
		const router = await startAt('/zones/1')
		await router.push('/settings/general')
		await router.push('/settings/avatar')
		expect(await closeAndSettle(router)).toBe('/zones/1')
	})

	it('falls back to the Overview for a window entered directly', async () => {
		const router = await startAt('/settings/general')
		await router.push('/settings/avatar')
		expect(await closeAndSettle(router)).toBe('/')
	})
})
