import {describe, it, expect, beforeEach} from 'vitest'
import {createRouter, createWebHistory, type Router} from 'vue-router'

import {closeWindow, currentWindowOpener, trackWindowOpeners} from './windowOpener'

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

	it('goes back through history instead of adding an entry', async () => {
		const router = await startAt('/zones/1')
		await router.push('/settings/general')
		const length = window.history.length
		await closeAndSettle(router)
		expect(window.history.length).toBe(length)
		expect(window.history.state.forward).toBe('/settings/general')
	})

	it('does not reopen the window it just closed on the next close', async () => {
		const router = await startAt('/')
		await router.push('/zones/1')
		await router.push('/settings/general')
		expect(await closeAndSettle(router)).toBe('/zones/1')
		expect(await closeAndSettle(router)).toBe('/')
	})

	it('replaces a window entered directly instead of pushing, and records no opener', async () => {
		const router = await startAt('/settings/general')
		const length = window.history.length
		const position = window.history.state.position
		expect(await closeAndSettle(router)).toBe('/')
		expect(window.history.length).toBe(length)
		expect(window.history.state.position).toBe(position)
		expect(currentWindowOpener()).toBeNull()
	})

	it('closes a window entered directly into the fallback, which then closes to the Overview', async () => {
		const router = await startAt('/settings/general')
		await closeWindow(router, '/zones/1')
		expect(router.currentRoute.value.fullPath).toBe('/zones/1')
		expect(currentWindowOpener()).toBeNull()
		expect(await closeAndSettle(router)).toBe('/')
	})

	it('drops the backdrop of a quest window it replaces', async () => {
		const router = await startAt('/zones/1')
		window.history.replaceState({...window.history.state, windowOpener: null, backdropView: '/zones/1'}, '')
		await closeWindow(router, '/zones/2')
		expect(window.history.state.backdropView).toBeUndefined()
	})

	it('keeps the opener a closed window returned to after Back and Forward', async () => {
		const router = await startAt('/')
		await router.push('/zones/1')
		await router.push('/settings/general')
		await closeAndSettle(router)
		router.forward()
		await new Promise<void>(resolve => { const stop = router.afterEach(() => { stop(); resolve() }) })
		expect(router.currentRoute.value.fullPath).toBe('/settings/general')
		expect(await closeAndSettle(router)).toBe('/zones/1')
		expect(await closeAndSettle(router)).toBe('/')
	})
})
