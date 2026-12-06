import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import {createPinia, setActivePinia} from 'pinia'

import CalendarMonth from './CalendarMonth.vue'

function mountRange(rangeStart: Date) {
	const pinia = createPinia()
	setActivePinia(pinia)
	return mount(CalendarMonth, {
		props: {mode: 'range', rangeStart, rangeEnd: null},
		global: {
			plugins: [pinia],
			mocks: {$t: (key: string) => key},
			directives: {tooltip: () => {}},
			stubs: {Icon: true},
		},
	})
}

const shownMonth = (wrapper: ReturnType<typeof mountRange>) =>
	(wrapper.find('select').element as HTMLSelectElement).value

describe('CalendarMonth.vue', () => {
	it('opens on the month a range starts in', () => {
		expect(shownMonth(mountRange(new Date(2026, 11, 7)))).toBe('11')
	})

	// The December grid also shows the last days of November, greyed out.
	it('moves to the new month when the range start steps onto a greyed day of the neighbouring month', async () => {
		const wrapper = mountRange(new Date(2026, 10, 30))
		expect(shownMonth(wrapper)).toBe('10')

		await wrapper.setProps({rangeStart: new Date(2026, 11, 7)})

		expect(shownMonth(wrapper)).toBe('11')
	})

	it('stays on the month when the new start lies in it', async () => {
		const wrapper = mountRange(new Date(2026, 11, 7))

		await wrapper.setProps({rangeStart: new Date(2026, 11, 14)})

		expect(shownMonth(wrapper)).toBe('11')
	})
})
