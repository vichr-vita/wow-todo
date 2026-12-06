import {beforeEach, describe, expect, it, vi} from 'vitest'
import {mount} from '@vue/test-utils'
import {createPinia, setActivePinia} from 'pinia'

const isMobile = vi.hoisted(() => ({value: true}))
vi.mock('@/composables/useIsMobile', async () => {
	const {ref: vueRef} = await import('vue')
	return {useIsMobile: () => vueRef(isMobile.value)}
})
vi.mock('@/message', () => ({error: vi.fn(), success: vi.fn()}))
vi.mock('@/i18n/lang/en.json', () => ({default: {}}))

import {useAuthStore} from '@/stores/auth'
import AddToHomeScreen from './AddToHomeScreen.vue'

function mountNotice(authenticated = true) {
	setActivePinia(createPinia())
	useAuthStore().setAuthenticated(authenticated)
	return mount(AddToHomeScreen, {
		global: {
			mocks: {$t: (key: string) => key},
			stubs: {XButton: {template: '<button><slot /></button>'}},
		},
	})
}

describe('AddToHomeScreen.vue', () => {
	beforeEach(() => {
		localStorage.clear()
		isMobile.value = true
	})

	it('shows once to a signed-in phone player', () => {
		expect(mountNotice().find('.add-to-home-screen').exists()).toBe(true)
	})

	it('stays hidden on a wide screen and for a signed-out visitor', () => {
		isMobile.value = false
		expect(mountNotice().find('.add-to-home-screen').exists()).toBe(false)
		isMobile.value = true
		expect(mountNotice(false).find('.add-to-home-screen').exists()).toBe(false)
	})

	it('stays dismissed once the player closed it', async () => {
		const wrapper = mountNotice()
		await wrapper.find('button').trigger('click')

		expect(wrapper.find('.add-to-home-screen').exists()).toBe(false)
		expect(localStorage.getItem('hideAddToHomeScreenMessage')).toBe('true')
		expect(mountNotice().find('.add-to-home-screen').exists()).toBe(false)
	})
})
