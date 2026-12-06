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

	it('falls back to the first letter in a one-day segment', () => {
		const withInitial = ['November 2026', 'Nov', 'N']
		expect(fitMonthLabel(withInitial, measure('N') + CHROME, measure, CHROME)).toBe('N')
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
	const all = [true, true, true]

	it('keeps the names when every one fits a column with a gap', () => {
		expect(weekdayLabelsShown(names, 24, measure, all)).toEqual(names)
	})

	it('uses the first letters for the whole row when a name does not fit', () => {
		expect(weekdayLabelsShown(names, 20, measure, all)).toEqual(['S', 'M', 'T'])
	})

	it('shows none when not even the letters fit', () => {
		expect(weekdayLabelsShown(names, 9, measure, all)).toEqual(['', '', ''])
	})

	it('shows weekdays in every column when no column has a number', () => {
		expect(weekdayLabelsShown(names, 20, measure, [false, false, false])).toEqual(['S', 'M', 'T'])
	})

	it('leaves out the weekday of a column without a number when other columns have one', () => {
		expect(weekdayLabelsShown(names, 20, measure, [false, true, false])).toEqual(['', 'M', ''])
	})
})

// Every range of 1 to 120 days at the phone timeline width and at desktop panel widths, with
// character widths from narrow to wide fonts: the rows never mix labels in a way that
// breaks the baseline.
describe('header rows across every range width', () => {
	const MONDAY = 1
	const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

	// Mirrors GanttChart: a range narrower than 600px is squeezed to fit; wider panels keep
	// columns of at least 30px and scroll a longer range.
	function dayWidthFor(panelWidth: number, dayCount: number) {
		if (panelWidth < 600 || panelWidth / dayCount >= 30) return panelWidth / dayCount
		return panelWidth / Math.floor(panelWidth / 30)
	}

	// The days of a range that starts on `firstDayOfWeek` and day-of-month 20 of a 31-day month.
	function range(dayCount: number, firstDayOfWeek: number): HeaderDay[] {
		return Array.from({length: dayCount}, (_, index) => ({
			dayNumberText: String(((19 + index) % 31) + 1),
			dayOfWeek: (firstDayOfWeek + index) % 7,
		}))
	}

	const gaps = (indexes: number[]) => indexes.slice(1).map((value, order) => value - indexes[order])

	for (const [panelName, panelWidth] of [['phone 310px', 310], ['desktop 1100px', 1100], ['desktop 1800px', 1800]] as const) {
		for (const charWidth of [5, 7, 9]) {
			it(`keeps both rows regular for ${panelName} and ${charWidth}px characters`, () => {
				const measureText = (text: string) => text.length * charWidth
				for (let dayCount = 1; dayCount <= 120; dayCount++) {
					for (let firstDayOfWeek = 0; firstDayOfWeek < 7; firstDayOfWeek++) {
						const days = range(dayCount, firstDayOfWeek)
						const dayWidth = dayWidthFor(panelWidth, dayCount)
						const where = `${dayCount} days, week starting on ${firstDayOfWeek}, ${dayWidth}px columns`
						const numbers = dayNumbersShown(days, dayWidth, measureText)
						const weekdays = weekdayLabelsShown(days.map(day => NAMES[day.dayOfWeek]), dayWidth, measureText, numbers)

						const numberColumns = numbers.flatMap((shown, index) => shown ? [index] : [])
						const weekdayColumns = weekdays.flatMap((label, index) => label ? [index] : [])

						// Numbers: every column, none, or Mondays at one regular interval.
						if (numberColumns.length !== days.length) {
							numberColumns.forEach(index => expect(days[index].dayOfWeek, where).toBe(MONDAY))
							expect(new Set(gaps(numberColumns)).size, where).toBeLessThanOrEqual(1)
						}

						// Weekdays: none, or in the same columns as the numbers, or in every column
						// when there are no numbers.
						if (weekdayColumns.length > 0) {
							expect(weekdayColumns, where).toEqual(numberColumns.length > 0 ? numberColumns : days.map((_, index) => index))
						}
						// A weekday label of one column and a number label of another never share a row.
						weekdayColumns.forEach(index => {
							if (numberColumns.length > 0) expect(numbers[index], where).toBe(true)
						})
						// All weekday labels in a row have the same form (all names or all letters).
						expect(new Set(weekdays.filter(Boolean).map(label => label.length)).size, where).toBeLessThanOrEqual(1)
					}
				}
			})
		}
	}
})
