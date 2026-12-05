import {afterEach, describe, expect, it, vi} from 'vitest'
import {defineComponent} from 'vue'
import {mount, flushPromises} from '@vue/test-utils'
import {createRouter, createMemoryHistory} from 'vue-router'

vi.mock('@/stores/base', () => ({useBaseStore: () => ({currentProjectId: 0})}))
vi.mock('@/composables/useProjects', () => ({useProjects: () => ({projects: {}})}))

import {useRouteWithModal} from './useRouteWithModal'

const Page = defineComponent({template: '<div />'})

// Navigates to /dialog with a backdrop in the history state, as a menu link does.
async function openOverBackdrop(dialogMeta: Record<string, unknown>) {
	const router = createRouter({
		history: createMemoryHistory(),
		routes: [
			{path: '/log', component: Page},
			{path: '/dialog', component: Page, props: () => ({}), meta: dialogMeta},
		],
	})
	await router.push('/log')
	window.history.replaceState({backdropView: '/log'}, '')
	await router.push('/dialog')

	let modal!: ReturnType<typeof useRouteWithModal>
	mount(defineComponent({
		setup() {
			modal = useRouteWithModal()
			return () => null
		},
	}), {global: {plugins: [router]}})
	await flushPromises()
	return modal
}

describe('useRouteWithModal', () => {
	afterEach(() => window.history.replaceState(null, ''))

	it('keeps a dialog that draws its own window in the router view over the backdrop page', async () => {
		const {routeWithModal, currentModal, dialogOverBackdrop} = await openOverBackdrop({showAsModal: true})

		expect(routeWithModal.value.path).toBe('/log')
		expect(dialogOverBackdrop.value).toBe(true)
		expect(currentModal.value).toBeUndefined()
	})

	it('wraps a page without its own window in the modal', async () => {
		const {routeWithModal, currentModal, dialogOverBackdrop} = await openOverBackdrop({})

		expect(routeWithModal.value.path).toBe('/log')
		expect(dialogOverBackdrop.value).toBe(false)
		expect(currentModal.value).toBeDefined()
	})
})
