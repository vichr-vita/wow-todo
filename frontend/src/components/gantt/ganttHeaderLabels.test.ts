import {describe, it, expect} from 'vitest'

import {
	dayNumbersShown,
	fitMonthLabel,
	ganttHeaderLayout,
	monthSegments,
	weekdayLabelsShown,
	type HeaderDay,
	type HeaderLayout,
	type HeaderMeasures,
	type HeaderText,
} from './ganttHeaderLabels'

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
		// 1.5px columns: 10.5px a week cannot hold 14px; 21px for two weeks can. Days 1 and 57
		// would cross the ends of the timeline.
		const days = monthDays(60, 1)
		const mondays = shownDates(days, dayNumbersShown(days, 1.5, measure))
		expect(mondays).toEqual(['15', '29', '43'])
	})

	it('shows no numbers when even two weeks are too narrow for one', () => {
		// 1px columns: 14px for two weeks cannot hold 14px plus the gap.
		expect(dayNumbersShown(monthDays(90, 1), 1, measure).some(Boolean)).toBe(false)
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
						// every one or two weeks. No smaller step would have fitted the widest number.
						if (numberColumns.length !== days.length && numberColumns.length > 1) {
							const steps = new Set(gaps(numberColumns))
							expect(steps.size, where).toBe(1)
							const [step] = steps
							expect([2, 7, 14], where).toContain(step)
							if (step >= 7) numberColumns.forEach(index => expect(days[index].dayOfWeek, where).toBe(MONDAY))
							const widest = Math.max(...days.map(day => measureText(day.dayNumberText)))
							for (const smaller of [1, 2, 7].filter(candidate => candidate < step)) {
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

describe('monthSegments', () => {
	it('gives a month that only touches the range its one day', () => {
		const segments = monthSegments(daysFrom(new Date(2027, 0, 31), 60), 310 / 60)
		expect(segments.map(segment => segment.dayCount)).toEqual([1, 28, 31])
	})
})

function daysFrom(start: Date, count: number) {
	return Array.from({length: count}, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const TEXT: HeaderText = {
	monthName: date => `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`,
	monthAbbreviation: date => MONTH_NAMES[date.getMonth()].slice(0, 3),
	weekday: date => WEEKDAY_NAMES[date.getDay()],
}

// Text `charWidth` wide per character in the lower row, a tenth wider in the tabs and a fifth
// narrower in the weekdays, with the tabs' Classic-pixel chrome at the phone scale. 9px
// characters come close to the rendered Friz Quadrata on a phone ("Sep" 30px in a tab, 27px
// in the lower row; "30" 16px).
function measuresFor(charWidth: number): HeaderMeasures {
	return {
		tabLabel: text => text.length * charWidth * 1.1,
		tabChrome: 2 * (3 + 8) * 1.1,
		tabTightChrome: 2 * (3 + 2) * 1.1,
		lowerLabel: text => text.length * charWidth,
		weekday: text => text.length * charWidth * 0.8,
	}
}

describe('ganttHeaderLayout', () => {
	const measures = measuresFor(9)

	it('shows months over days for two weeks on a phone', () => {
		const layout = ganttHeaderLayout(daysFrom(new Date(2026, 11, 3), 14), 310 / 14, TEXT, measures)
		expect(layout.scale).toBe('days')
		expect(layout.tabs.map(tab => tab.text)).toEqual(['December 2026'])
	})

	it('shows years over month abbreviations for eight months on a phone', () => {
		const layout = ganttHeaderLayout(daysFrom(new Date(2026, 10, 1), 240), 310 / 240, TEXT, measures)
		expect(layout.scale).toBe('months')
		if (layout.scale !== 'months') return
		expect(layout.tabs.map(tab => tab.text)).toEqual(['2026', '2027'])
		expect(layout.periods.map(period => period.text)).toEqual(['Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'])
	})

	it('falls back to month initials for a year on a phone', () => {
		const layout = ganttHeaderLayout(daysFrom(new Date(2027, 0, 1), 365), 310 / 365, TEXT, measures)
		expect(layout.scale === 'months' && layout.periods.map(period => period.text).join(' ')).toBe('J F M A M J J A S O N D')
	})

	it('labels quarters by their first month for two years on a phone', () => {
		const layout = ganttHeaderLayout(daysFrom(new Date(2027, 0, 1), 730), 310 / 730, TEXT, measures)
		expect(layout.scale === 'months' && layout.periods.map(period => period.text).join(' ')).toBe('Jan Apr Jul Oct Jan Apr Jul Oct')
	})

	it('labels half years for three years on a phone', () => {
		const layout = ganttHeaderLayout(daysFrom(new Date(2027, 0, 1), 1100), 310 / 1100, TEXT, measures)
		expect(layout.tabs.map(tab => tab.text)).toEqual(['2027', '2028', '2029', ''])
		expect(layout.scale === 'months' && layout.periods.map(period => period.text).join(' ')).toBe('Jan Jul Jan Jul Jan Jul ')
	})

	it('leaves a sliver of a month at the range start unlabelled', () => {
		const layout = ganttHeaderLayout(daysFrom(new Date(2026, 11, 30), 365), 310 / 365, TEXT, measures)
		expect(layout.scale === 'months' && layout.periods[0].text).toBe('')
		expect(layout.tabs[0].text).toBe('')
	})
})

// Every start date from November 2026 to December 2027 with every length of the phone and
// desktop sweeps, at the phone timeline width and a desktop panel, for narrow and wide fonts:
// both rows always carry labels in one form at one regular step, and every row is exactly as
// wide as the timeline.
describe('header layout across every range', () => {
	const LENGTHS = [
		...Array.from({length: 40}, (_, index) => index + 1),
		45, 50, 60, 75, 90, 100, 120, 150, 180, 210, 240, 270, 300, 365, 400, 500, 730, 900, 1100,
	]
	const FIRST = new Date(2026, 10, 1)
	const LAST = new Date(2027, 11, 31)
	const GAP = 3

	// Mirrors GanttChart: a panel narrower than 600px squeezes the range to fit; wider panels
	// keep columns of at least 30px and scroll a longer range.
	function dayWidthFor(panelWidth: number, dayCount: number) {
		if (panelWidth < 600 || panelWidth / dayCount >= 30) return panelWidth / dayCount
		return panelWidth / Math.floor(panelWidth / 30)
	}

	const near = (a: number, b: number) => Math.abs(a - b) < 1e-9

	// A row of segments: widths and days add up to the timeline; a segment without a label is a
	// partial one at either end; the labels share one form, with none shorter than three
	// characters unless the whole row is initials.
	function segmentProblems(segments: {dayCount: number, width: number, text: string}[], length: number, dayWidth: number): string[] {
		const problems: string[] = []
		if (!near(segments.reduce((sum, segment) => sum + segment.width, 0), length * dayWidth)) problems.push('widths do not add up')
		if (segments.reduce((sum, segment) => sum + segment.dayCount, 0) !== length) problems.push('days do not add up')
		if (segments.some(segment => !near(segment.width, segment.dayCount * dayWidth))) problems.push('a width is off the day grid')
		const labels = segments.filter(segment => segment.text).map(segment => segment.text)
		if (labels.length === 0) problems.push('blank row')
		segments.forEach((segment, index) => {
			if (!segment.text && index > 0 && index < segments.length - 1) problems.push(`unlabelled inner segment ${index}`)
		})
		if (!labels.every(label => label.length === 1) && labels.some(label => label.length < 3)) problems.push('short label')
		return problems
	}

	function layoutProblems(layout: HeaderLayout, length: number, dayWidth: number, measures: HeaderMeasures): string[] {
		const problems = segmentProblems(layout.tabs, length, dayWidth).map(problem => `tabs: ${problem}`)
		layout.tabs.forEach(tab => {
			const chrome = tab.tight ? measures.tabTightChrome : measures.tabChrome
			if (tab.text && measures.tabLabel(tab.text) + chrome > tab.width) problems.push(`tab "${tab.text}" does not fit`)
		})

		if (layout.scale === 'days') {
			// Months: the full name or the abbreviation, so every tab names its month.
			layout.tabs.forEach(tab => {
				if (tab.text && tab.text !== TEXT.monthName(tab.date) && tab.text !== TEXT.monthAbbreviation(tab.date)) problems.push(`tab "${tab.text}"`)
			})
			const columns = layout.dayNumbers.flatMap((shown, index) => shown ? [index] : [])
			if (columns.length === 0) problems.push('no day numbers')
			const steps = new Set(columns.slice(1).map((column, order) => column - columns[order]))
			if (steps.size > 1 || [...steps].some(step => ![1, 2, 7, 14].includes(step))) problems.push(`day steps ${[...steps]}`)
			if (new Set(layout.weekdays.filter(Boolean).map(label => label.length)).size > 1) problems.push('mixed weekday forms')
			return problems
		}

		layout.tabs.forEach(tab => {
			if (tab.text && tab.text !== String(tab.date.getFullYear())) problems.push(`tab "${tab.text}"`)
		})
		problems.push(...segmentProblems(layout.periods, length, dayWidth).map(problem => `periods: ${problem}`))
		const labelled = layout.periods.filter(period => period.text)
		// One form for the row: every label the abbreviation, or every label the initial.
		if (new Set(labelled.map(period => period.text.length === 1)).size > 1) problems.push('mixed period forms')
		labelled.forEach(period => {
			if (period.date.getMonth() % layout.monthsPerPeriod !== 0) problems.push(`"${period.text}" off the period start`)
			if (!TEXT.monthAbbreviation(period.date).startsWith(period.text)) problems.push(`"${period.text}" names another month`)
			if (measures.lowerLabel(period.text) + GAP > period.width) problems.push(`"${period.text}" does not fit`)
		})
		// One step: consecutive labels lie monthsPerPeriod months apart.
		labelled.slice(1).forEach((period, order) => {
			const previous = labelled[order].date
			const months = (period.date.getFullYear() - previous.getFullYear()) * 12 + period.date.getMonth() - previous.getMonth()
			if (months !== layout.monthsPerPeriod) problems.push(`labels ${months} months apart`)
		})
		return problems
	}

	for (const panelWidth of [310, 1100]) {
		for (const charWidth of [6, 9]) {
			it(`reads at every start and length at ${panelWidth}px with ${charWidth}px characters`, () => {
				const measures = measuresFor(charWidth)
				const failures: string[] = []
				const scales = new Map<number, Set<string>>()
				let checked = 0
				for (let start = FIRST; start <= LAST; start = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)) {
					for (const length of LENGTHS) {
						const dayWidth = dayWidthFor(panelWidth, length)
						const layout = ganttHeaderLayout(daysFrom(start, length), dayWidth, TEXT, measures)
						const problems = layoutProblems(layout, length, dayWidth, measures)
						if (problems.length) failures.push(`${start.toDateString()}, ${length} days: ${problems.join('; ')}`)
						const scale = layout.scale === 'days' ? 'days' : `months/${layout.monthsPerPeriod}`
						scales.set(length, (scales.get(length) ?? new Set()).add(scale))
						checked++
					}
				}
				expect(failures.slice(0, 20)).toEqual([])
				expect(checked).toBe(426 * LENGTHS.length)
				// Short ranges keep the day scale everywhere, so the header the presets show is unchanged.
				for (let length = 1; length <= 120; length++) {
					if (scales.has(length)) expect([...scales.get(length)!], `${length} days`).toEqual(['days'])
				}
				// A desktop panel scrolls a long range at 30px a day, so it never leaves the day scale.
				if (panelWidth > 600) scales.forEach((found, length) => expect([...found], `${length} days`).toEqual(['days']))
			}, 120_000)
		}
	}
})
