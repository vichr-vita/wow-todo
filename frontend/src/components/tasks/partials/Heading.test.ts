import {describe, it, expect, vi} from 'vitest'
import {defineComponent, h, ref} from 'vue'
import {mount, flushPromises} from '@vue/test-utils'
import {createRouter, createMemoryHistory, RouterView} from 'vue-router'
import {createI18n} from 'vue-i18n'

import en from '@/i18n/lang/en.json'
import type {Task} from '@/client/generated'

const updateTask = vi.hoisted(() => vi.fn(async (task: {title: string}) => task))

vi.mock('@/client/queries/taskMutations', () => ({
	useUpdateTaskMutation: () => ({mutateAsync: updateTask, isPending: ref(false)}),
}))
vi.mock('@/message', () => ({error: vi.fn(), success: vi.fn()}))
vi.mock('@/helpers/wowSound', () => ({playSound: vi.fn()}))

import Heading from './Heading.vue'

const task = {id: 7, title: 'Wolf Pups', project_id: 1} as Task

// Mounts the title in a routed view, the way the quest page renders it.
async function mountRoutedHeading() {
	const router = createRouter({
		history: createMemoryHistory(),
		routes: [
			{path: '/task', component: () => h(Heading, {task, canWrite: true})},
			{path: '/zone', component: {template: '<div />'}},
		],
	})
	await router.push('/task')
	await router.isReady()

	const wrapper = mount(defineComponent({render: () => h(RouterView)}), {
		global: {plugins: [router, createI18n({legacy: false, locale: 'en', messages: {en}})]},
		attachTo: document.body,
	})
	await flushPromises()
	return {wrapper, router}
}

describe('Heading', () => {
	it('saves a title still being typed when the route is left', async () => {
		const {wrapper, router} = await mountRoutedHeading()
		updateTask.mockClear()

		const title = wrapper.get('h1.title')
		title.element.textContent = 'Wolf Pups of the Mill Pond'
		await title.trigger('input')
		await router.push('/zone')
		await flushPromises()

		expect(updateTask).toHaveBeenCalledTimes(1)
		expect(updateTask).toHaveBeenCalledWith(expect.objectContaining({id: 7, title: 'Wolf Pups of the Mill Pond'}))
	})

	it('sends no request when the title was not changed', async () => {
		const {router} = await mountRoutedHeading()
		updateTask.mockClear()

		await router.push('/zone')
		await flushPromises()

		expect(updateTask).not.toHaveBeenCalled()
	})
})
