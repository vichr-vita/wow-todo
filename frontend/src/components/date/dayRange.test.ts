import {describe, it, expect} from 'vitest'

import {resolvePreset, stepDayRange} from './dayRange'

const day = (month: number, date: number, year = 2026) => new Date(year, month - 1, date)

describe('resolvePreset', () => {
	it('turns the exclusive datemath end into the last included day', () => {
		// Sunday, Dec 6 2026; weeks start on Monday.
		const range = resolvePreset({key: 'thisWeek', label: '', from: 'now/w', to: 'now/w+1w'}, new Date(2026, 11, 6, 15, 30))
		expect(range).toEqual({start: day(11, 30), end: day(12, 6)})
	})
})

describe('stepDayRange', () => {
	it('steps a range of days by its own length', () => {
		expect(stepDayRange({start: day(12, 7), end: day(12, 20)}, 1)).toEqual({start: day(12, 21), end: day(1, 3, 2027)})
		expect(stepDayRange({start: day(12, 7), end: day(12, 20)}, -1)).toEqual({start: day(11, 23), end: day(12, 6)})
	})

	it('steps whole months by months, whatever their length', () => {
		expect(stepDayRange({start: day(1, 1), end: day(1, 31)}, 1)).toEqual({start: day(2, 1), end: day(2, 28)})
		expect(stepDayRange({start: day(12, 1), end: day(2, 28, 2027)}, -1)).toEqual({start: day(9, 1), end: day(11, 30)})
	})
})
