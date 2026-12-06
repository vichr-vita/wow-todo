import {describe, it, expect} from 'vitest'

import {dayNumbersShown, fitMonthLabel, weekdayLabelsShown, type HeaderDay} from './ganttHeaderLabels'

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

// Consecutive days from a Monday-first start; day 1 falls on `firstDayOfWeek`.
function monthDays(count: number, firstDayOfWeek: number): HeaderDay[] {
	return Array.from({length: count}, (_, index) => ({
		dayNumberText: String(index + 1),
		dayOfWeek: (firstDayOfWeek + index) % 7,
	}))
}

const shownDates = (days: HeaderDay[], shown: boolean[]) => days.filter((_, index) => shown[index]).map(day => day.dayNumberText)

describe('dayNumbersShown', () => {
	// 2-digit numbers are 14px wide, 1-digit 7px.
	it('shows every day when the widest number fits a column with a gap', () => {
		const days = monthDays(31, 4)
		expect(dayNumbersShown(days, 17, measure).every(Boolean)).toBe(true)
	})

	it('does not mix whole columns with a squeezed tail: one wide number puts the row on Mondays', () => {
		// 10px columns fit "1".."9" but not "10".."31"; day 1 is a Friday, so Mondays are 4, 11, 18, 25.
		const days = monthDays(31, 5)
		expect(shownDates(days, dayNumbersShown(days, 10, measure))).toEqual(['4', '11', '18', '25'])
	})

	it('shows nothing but Mondays, whatever the weekday of the first day', () => {
		const days = monthDays(30, 3)
		const shown = dayNumbersShown(days, 10, measure)
		days.forEach((day, index) => { if (shown[index]) expect(day.dayOfWeek).toBe(1) })
	})

	it('hides a Monday number that would run past the last column', () => {
		const shown = dayNumbersShown(monthDays(29, 1), 10, measure) // day 29 is a Monday
		expect(shown[28]).toBe(false)
		expect(shown[0]).toBe(true)
	})

	it('hides a Monday number that would start before the first column', () => {
		const shown = dayNumbersShown([{dayNumberText: '30', dayOfWeek: 1}, ...monthDays(29, 2)], 10, measure)
		expect(shown[0]).toBe(false)
	})

	it('takes every second Monday when a week is too narrow for one number', () => {
		// 1.5px columns: 10.5px a week cannot hold 14px; 21px for two weeks can.
		const days = monthDays(60, 1)
		const shown = dayNumbersShown(days, 1.5, measure)
		const mondays = shownDates(days, shown)
		expect(mondays.length).toBeGreaterThan(1)
		expect(mondays.length).toBeLessThanOrEqual(5)
	})

	it('shows no numbers when even a month is too narrow for one', () => {
		expect(dayNumbersShown(monthDays(90, 1), 0.5, measure).some(Boolean)).toBe(false)
	})
})

describe('weekdayLabelsShown', () => {
	const names = ['Sun', 'Mon', 'Tue']

	it('keeps the names when every one fits a column with a gap', () => {
		expect(weekdayLabelsShown(names, 24, measure)).toEqual(names)
	})

	it('uses the first letters for the whole row when a name does not fit', () => {
		expect(weekdayLabelsShown(names, 20, measure)).toEqual(['S', 'M', 'T'])
	})

	it('shows none when not even the letters fit', () => {
		expect(weekdayLabelsShown(names, 9, measure)).toEqual(['', '', ''])
	})
})
