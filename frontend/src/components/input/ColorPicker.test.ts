import {describe, it, expect, vi} from 'vitest'
import {mount} from '@vue/test-utils'
import {nextTick} from 'vue'
import ColorPicker from './ColorPicker.vue'

vi.mock('vue-i18n', async importOriginal => ({
	...await importOriginal<typeof import('vue-i18n')>(),
	useI18n: () => ({t: (key: string) => key}),
}))

function mountPicker(modelValue: string) {
	const emitted: string[] = []
	const wrapper = mount(ColorPicker, {
		props: {
			modelValue,
			'onUpdate:modelValue': (val: string) => emitted.push(val),
		},
		global: {mocks: {$t: (key: string) => key}, directives: {tooltip: {}}},
	})
	return {wrapper, emitted}
}

describe('ColorPicker', () => {
	it('emits when the user picks a color', async () => {
		const {wrapper, emitted} = mountPicker('')
		await wrapper.find('input[type="color"]').setValue('#00ff00')
		expect(emitted).toEqual(['#00ff00'])
	})

	it('does not echo external model changes back as updates', async () => {
		const {wrapper, emitted} = mountPicker('ff0000')
		await nextTick()

		// The API returns colors without the leading '#'
		await wrapper.setProps({modelValue: '00ff00'})
		await wrapper.setProps({modelValue: '#0000ff'})
		await nextTick()

		expect(emitted).toEqual([])
	})

	it('emits an empty value on reset', async () => {
		const {wrapper, emitted} = mountPicker('ff0000')
		await wrapper.find('button.button').trigger('click')
		expect(emitted).toEqual([''])
	})

	it('emits a preset when its swatch is chosen and marks it pressed', async () => {
		const {wrapper, emitted} = mountPicker('')
		const epic = wrapper.find('button[aria-label="input.colors.epic"]')
		await epic.trigger('click')
		expect(emitted).toEqual(['#a335ee'])
		expect(epic.attributes('aria-pressed')).toBe('true')
		expect(wrapper.find('.dye-name').text()).toBe('input.colors.epic')
	})
})
