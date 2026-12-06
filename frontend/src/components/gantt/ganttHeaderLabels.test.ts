import {describe, it, expect} from 'vitest'

import {fitMonthLabel, showsDayNumber} from './ganttHeaderLabels'

// Every character is 7px wide, so widths in these tests are easy to read.
const measure = (text: string) => text.length * 7

describe('fitMonthLabel', () => {
	const CHROME = 22
	const candidates = ['December 2026', 'Dec']

	it('prefers the long name when it fits', () => {
		expect(fitMonthLabel(candidates, measure('December 2026') + CHROME, measure, CHROME)).toBe('December 2026')
	})

	it('falls back to the short name when the long one does not fit', () => {
		expect(fitMonthLabel(candidates, measure('December 2026') + CHROME - 1, measure, CHROME)).toBe('Dec')
	})

	it('counts the padding and borders, so a segment as wide as the text is too narrow', () => {
		const textOnly = measure('Dec')
		expect(fitMonthLabel(candidates, textOnly, measure, CHROME)).toBe('')
		expect(fitMonthLabel(candidates, textOnly + CHROME, measure, CHROME)).toBe('Dec')
	})

	it('shows nothing in a segment too narrow for any candidate', () => {
		expect(fitMonthLabel(candidates, 12, measure, CHROME)).toBe('')
	})
})

describe('showsDayNumber', () => {
	const MONDAY = 1
	const TUESDAY = 2

	it('shows a number that fits its own column on any weekday', () => {
		expect(showsDayNumber('12', TUESDAY, 3, 14, 14, measure)).toBe(true)
	})

	it('hides a number wider than its column unless it is a Monday', () => {
		expect(showsDayNumber('12', TUESDAY, 3, 31, 10, measure)).toBe(false)
		expect(showsDayNumber('12', MONDAY, 3, 31, 10, measure)).toBe(true)
	})

	it('hides a Monday number that would run past the last column', () => {
		expect(showsDayNumber('30', MONDAY, 29, 30, 10, measure)).toBe(false)
	})

	it('hides a Monday number that would start before the first column', () => {
		expect(showsDayNumber('30', MONDAY, 0, 30, 10, measure)).toBe(false)
	})

	it('hides Monday numbers that would run into each other', () => {
		// 7 columns of 1.5px leave 10.5px per week for a 14px number.
		expect(showsDayNumber('12', MONDAY, 10, 200, 1.5, measure)).toBe(false)
	})
})
