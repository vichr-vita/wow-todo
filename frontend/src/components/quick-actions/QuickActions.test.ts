import {describe, it, expect, beforeEach, vi} from 'vitest'
import {defineComponent, h} from 'vue'
import {mount, flushPromises} from '@vue/test-utils'
import {setActivePinia, createPinia} from 'pinia'
import {createI18n} from 'vue-i18n'
import {createRouter, createMemoryHistory} from 'vue-router'
import {VueQueryPlugin, QueryClient} from '@tanstack/vue-query'

import QuickActions from '@/components/quick-actions/QuickActions.vue'
import {useBaseStore} from '@/stores/base'
import {normalizeProject, type ProjectResponse} from '@/client/queries/projects'
import en from '@/i18n/lang/en.json'
import type {QuickAddPrefill} from '@/helpers/quickAddPrefill'

const sdk = vi.hoisted(() => ({
	teamsList: vi.fn(async () => ({data: {items: []}})),
	tasksList: vi.fn(async () => ({data: {items: []}})),
	labelsList: vi.fn(async () => ({data: {items: [], total_pages: 1}})),
	projectsList: vi.fn(async () => ({data: {items: [], total_pages: 1}})),
	projectsRead: vi.fn(async () => ({data: {id: 1, title: 'Test'}})),
}))

vi.mock('@/client/generated', () => sdk)

const i18n = createI18n({legacy: false, locale: 'en', messages: {en}})

async function mountQuickActions(project: ProjectResponse | null, prefill: QuickAddPrefill | null = null) {
	const errors: unknown[] = []
	const router = createRouter({
		history: createMemoryHistory(),
		routes: [{path: '/', name: 'home', component: {template: '<div />'}}],
	})
	await router.push('/')
	await router.isReady()

	// The stores can only be created from within a component setup because the
	// base store itself calls useI18n().
	const Host = defineComponent({
		setup() {
			const baseStore = useBaseStore()
			baseStore.setCurrentProject(project)
			baseStore.setQuickActionsActive(true, prefill)
			return () => h(QuickActions)
		},
	})

	const wrapper = mount(Host, {
		global: {
			plugins: [i18n, router, [VueQueryPlugin, {queryClient: new QueryClient()}]],
			stubs: {
				Modal: {template: '<div><slot /></div>'},
				QuickAddMagic: true,
				BaseButton: {template: '<a><slot /></a>'},
				Icon: true,
				XLabel: true,
				SingleTaskInlineReadonly: true,
			},
			directives: {focus: {}},
			config: {
				errorHandler(err: unknown) {
					errors.push(err)
				},
			},
		},
		attachTo: document.body,
	})
	await flushPromises()
	return {wrapper, errors}
}

describe('QuickActions', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
	})

	it('opens without a current project', async () => {
		const {wrapper, errors} = await mountQuickActions(null)

		expect(errors).toEqual([])
		expect(wrapper.find('.quick-actions').exists()).toBe(true)
	})

	it('opens with a current project', async () => {
		const {wrapper, errors} = await mountQuickActions(normalizeProject({id: 1, title: 'Test'}))

		expect(errors).toEqual([])
		expect(wrapper.find('.quick-actions').exists()).toBe(true)
	})

	it('prevents the Escape keydown default so closing does not leave fullscreen', async () => {
		const {wrapper, errors} = await mountQuickActions(null)

		const event = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true})
		wrapper.get('input.input').element.dispatchEvent(event)
		await flushPromises()

		expect(errors).toEqual([])
		expect(event.defaultPrevented).toBe(true)
		expect(useBaseStore().quickActionsActive).toBe(false)
	})

	it('closes on the first Escape even with typed text', async () => {
		const {wrapper, errors} = await mountQuickActions(null)
		const input = wrapper.get('input.input')
		await input.setValue('wolf')
		await input.trigger('keydown', {key: 'Escape'})
		await flushPromises()

		expect(errors).toEqual([])
		expect(useBaseStore().quickActionsActive).toBe(false)
	})

	it('closes on the first Escape from a focused result', async () => {
		const {wrapper, errors} = await mountQuickActions(null)
		await wrapper.get('.result-item-button').trigger('keydown', {key: 'Escape'})
		await flushPromises()

		expect(errors).toEqual([])
		expect(useBaseStore().quickActionsActive).toBe(false)
	})

	it('finds no quests for a tag prefix that matches no tag', async () => {
		const {wrapper, errors} = await mountQuickActions(null)
		sdk.tasksList.mockClear()

		const input = wrapper.get('input.input')
		await input.setValue('*silver')
		await input.trigger('keyup', {key: 'r'})
		await new Promise(resolve => setTimeout(resolve, 200))
		await flushPromises()

		expect(errors).toEqual([])
		expect(sdk.tasksList).not.toHaveBeenCalled()
	})

	it('finds no quests for a zone prefix that matches no zone exactly', async () => {
		const {wrapper, errors} = await mountQuickActions(null)
		sdk.tasksList.mockClear()

		const input = wrapper.get('input.input')
		await input.setValue('+Dusk')
		await input.trigger('keyup', {key: 'k'})
		await new Promise(resolve => setTimeout(resolve, 200))
		await flushPromises()

		expect(errors).toEqual([])
		expect(sdk.tasksList).not.toHaveBeenCalled()
	})

	it('opens the new task command with a prefill', async () => {
		const {wrapper, errors} = await mountQuickActions(null, {title: 'Page', url: 'https://example.com', description: ''})

		expect(errors).toEqual([])
		expect((wrapper.get('input.input').element as HTMLInputElement).value).toBe('"Page"')
		expect(wrapper.get('.prefill-description').text()).toContain('https://example.com')
	})
})
