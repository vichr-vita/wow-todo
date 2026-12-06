import {describe, it, expect, afterEach} from 'vitest'
import {mount} from '@vue/test-utils'

import Logo from './Logo.vue'

afterEach(() => {
	window.CUSTOM_LOGO_URL = ''
	window.CUSTOM_LOGO_URL_DARK = ''
})

describe('Logo.vue', () => {
	it('renders the client logo art without a custom logo', () => {
		window.CUSTOM_LOGO_URL = ''
		window.CUSTOM_LOGO_URL_DARK = ''

		const wrapper = mount(Logo)

		expect(wrapper.find('img').attributes('src')).toContain('/wow/textures/')
	})

	it('renders the custom logo as img', () => {
		window.CUSTOM_LOGO_URL = 'https://example.com/logo.png'

		const wrapper = mount(Logo)

		expect(wrapper.find('img').attributes('src')).toBe('https://example.com/logo.png')
	})
})
