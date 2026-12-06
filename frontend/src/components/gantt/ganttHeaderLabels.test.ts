import {describe, it, expect} from 'vitest'

import {dayNumbersShown, fitMonthLabel, monthSegments, weekdayLabelsShown, type HeaderDay} from './ganttHeaderLabels'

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

	it('does not mix whole columns with a squeezed tail: one wide number puts the row on every second day', () => {
		// 10px columns fit "1".."9" but not "10".."31"; two columns fit any number.
		const days = monthDays(31, 5)
		const shown = shownDates(days, dayNumbersShown(days, 10, measure))
		expect(shown).toEqual(['1', '3', '5', '7', '9', '11', '13', '15', '17', '19', '21', '23', '25', '27', '29'])
	})

	it('takes every second day on whichever phase shows more numbers', () => {
		// Days 20 to 30 in 10px columns: day 20 would start before the first column and day 30
		// end past the last, so the odd-indexed days show five numbers to the even ones' four.
		const days = Array.from({length: 11}, (_, index) => ({dayNumberText: String(20 + index), dayOfWeek: (index + 1) % 7}))
		expect(shownDates(days, dayNumbersShown(days, 10, measure))).toEqual(['21', '23', '25', '27', '29'])
	})

	it('falls back to Mondays when two columns are too narrow for a number', () => {
		// 8px columns: 16px for two days cannot hold 14px plus the gap; 56px a week can.
		const days = monthDays(31, 5)
		expect(shownDates(days, dayNumbersShown(days, 8, measure))).toEqual(['4', '11', '18', '25'])
	})

	it('shows nothing but Mondays, whatever the weekday of the first day', () => {
		const days = monthDays(30, 3)
		const shown = dayNumbersShown(days, 8, measure)
		days.forEach((day, index) => { if (shown[index]) expect(day.dayOfWeek).toBe(1) })
	})

	it('hides a Monday number that would run past the last column', () => {
		const shown = dayNumbersShown(monthDays(29, 1), 8, measure) // day 29 is a Monday
		expect(shown[28]).toBe(false)
		expect(shown[0]).toBe(true)
	})

	it('hides a Monday number that would start before the first column', () => {
		const shown = dayNumbersShown([{dayNumberText: '30', dayOfWeek: 1}, ...monthDays(29, 2)], 8, measure)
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

						// Numbers: every column, none, or one regular step: every second day, or Mondays
						// every one, two or four weeks. No smaller step would have fitted the widest number.
						if (numberColumns.length !== days.length && numberColumns.length > 1) {
							const steps = new Set(gaps(numberColumns))
							expect(steps.size, where).toBe(1)
							const [step] = steps
							expect([2, 7, 14, 28], where).toContain(step)
							if (step >= 7) numberColumns.forEach(index => expect(days[index].dayOfWeek, where).toBe(MONDAY))
							const widest = Math.max(...days.map(day => measureText(day.dayNumberText)))
							for (const smaller of [1, 2, 7, 14].filter(candidate => candidate < step)) {
								expect(widest + 3, where).toBeGreaterThan(smaller * dayWidth)
							}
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

// Every range of the phone and desktop sweeps: the month segments of the header add up to
// exactly the timeline width, so the months row can never be wider than the days.
describe('monthSegments', () => {
	const LENGTHS = [...Array.from({length: 40}, (_, index) => index + 1), 45, 50, 60, 75, 90, 100, 120]
	const FIRST = new Date(2026, 10, 1)
	const LAST = new Date(2027, 11, 31)

	function daysFrom(start: Date, count: number) {
		return Array.from({length: count}, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
	}

	for (const panelWidth of [310, 1100]) {
		it(`sums to the timeline width for every start date and length at ${panelWidth}px`, () => {
			let checked = 0
			for (let start = FIRST; start <= LAST; start = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)) {
				for (const length of LENGTHS) {
					const dayWidth = panelWidth / length
					const segments = monthSegments(daysFrom(start, length), dayWidth)
					const where = `${start.toDateString()}, ${length} days`
					expect(segments.reduce((sum, segment) => sum + segment.width, 0), where).toBeCloseTo(length * dayWidth, 9)
					expect(segments.reduce((sum, segment) => sum + segment.dayCount, 0), where).toBe(length)
					segments.forEach(segment => expect(segment.width, where).toBeCloseTo(segment.dayCount * dayWidth, 9))
					checked++
				}
			}
			expect(checked).toBe(426 * LENGTHS.length)
		})
	}

	it('gives a month that only touches the range its one day', () => {
		const segments = monthSegments(daysFrom(new Date(2027, 0, 31), 60), 310 / 60)
		expect(segments.map(segment => segment.dayCount)).toEqual([1, 28, 31])
	})
})
