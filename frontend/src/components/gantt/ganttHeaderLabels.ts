// Lays out the gantt timeline header so no part of it can widen the timeline, run past its
// ends or be cut: segment widths add up to the timeline width, and a label that does not
// fit is left out. The header picks its time scale from the pixels a day gets, like the
// header of a project planning chart: months over days for short ranges, years over months
// for long ones.

type MeasureText = (text: string) => number

export interface TimeSegment {
	key: string
	// The first day of the range that falls in this segment.
	date: Date
	dayCount: number
	width: number
}

// Groups the range's consecutive days that share a key into segments. Each width is the
// distance between the segment's edges on the day grid, so the widths add up to the timeline
// width however few days a segment has in the range.
function segmentDays(dates: Date[], dayWidth: number, keyOf: (date: Date) => string): TimeSegment[] {
	const segments: TimeSegment[] = []
	for (const date of dates) {
		const key = keyOf(date)
		const last = segments[segments.length - 1]
		if (last?.key === key) last.dayCount++
		else segments.push({key, date, dayCount: 1, width: 0})
	}
	let startDay = 0
	for (const segment of segments) {
		const endDay = startDay + segment.dayCount
		segment.width = endDay * dayWidth - startDay * dayWidth
		startDay = endDay
	}
	return segments
}

// One segment per calendar month of the range.
export function monthSegments(dates: Date[], dayWidth: number): TimeSegment[] {
	return segmentDays(dates, dayWidth, date => `${date.getFullYear()}-${date.getMonth()}`)
}

// The first month label whose rendered width plus the segment's own padding and borders
// fits the segment. The candidates run from the most to the least descriptive; a segment
// that fits none of them shows no text.
export function fitMonthLabel(
	candidates: string[],
	segmentWidth: number,
	measureText: MeasureText,
	chromeWidth: number,
): string {
	return candidates.find(text => measureText(text) + chromeWidth <= segmentWidth) ?? ''
}

const MONDAY = 1
const DAYS_PER_WEEK = 7
// Space kept between two neighbouring labels of a row, so they never read as one word.
const LABEL_GAP = 3
// Every how many weeks a Monday number shows, after every day and every second day. A wider
// step would leave too few numbers to read as dates, so the header moves to the month scale.
const MONDAY_STRIDES = [1, 2]

export interface HeaderDay {
	dayNumberText: string
	dayOfWeek: number
}

// Which day columns print their day number. The whole row follows one regular step, the
// smallest that leaves room for the widest number: every day, every second day, every
// Monday, then every second Monday; none when even that is too narrow. A number is centred on its column and may
// spill into the empty columns beside it, so it must stay inside the timeline; one that
// would cross either end is left out.
export function dayNumbersShown(days: HeaderDay[], dayWidth: number, measureText: MeasureText): boolean[] {
	const widest = Math.max(0, ...days.map(day => measureText(day.dayNumberText)))
	if (widest + LABEL_GAP <= dayWidth) return days.map(() => true)

	const timelineWidth = days.length * dayWidth
	const insideTimeline = (index: number) => {
		const half = measureText(days[index].dayNumberText) / 2
		const centre = (index + 0.5) * dayWidth
		return centre - half >= 0 && centre + half <= timelineWidth
	}
	const markShown = (indexes: number[]) => {
		const shown = new Set(indexes.filter(insideTimeline))
		return days.map((_, index) => shown.has(index))
	}

	if (widest + LABEL_GAP <= 2 * dayWidth) {
		// Of the two ways to take every second day, the one that shows more numbers.
		const [even, odd] = [0, 1].map(phase => markShown(days.map((_, index) => index).filter(index => index % 2 === phase)))
		const count = (shown: boolean[]) => shown.filter(Boolean).length
		return count(odd) > count(even) ? odd : even
	}

	const mondays = days.flatMap((day, index) => day.dayOfWeek === MONDAY ? [index] : [])
	for (const stride of MONDAY_STRIDES) {
		if (stride * DAYS_PER_WEEK * dayWidth < widest + LABEL_GAP) continue
		return markShown(mondays.filter((_, order) => order % stride === 0))
	}
	return days.map(() => false)
}

// The weekday label of each column: the names when the widest fits a column with a gap,
// else their first letters, else none. The row is uniform, except that a weekday never sits
// in a column without a day number when some columns do show one: it would take the top line
// there and push the numbered columns' weekdays down onto a different baseline.
export function weekdayLabelsShown(
	names: string[],
	dayWidth: number,
	measureText: MeasureText,
	numbersShown: boolean[],
): string[] {
	const anyNumberShown = numbersShown.some(Boolean)
	for (const labels of [names, names.map(name => name.charAt(0))]) {
		if (Math.max(0, ...labels.map(measureText)) + LABEL_GAP <= dayWidth) {
			return labels.map((label, index) => !anyNumberShown || numbersShown[index] ? label : '')
		}
	}
	return names.map(() => '')
}

// The fewest days a whole period of 1, 3, 6 or 12 months can have.
const SHORTEST_PERIOD_DAYS: Record<number, number> = {1: 28, 3: 90, 6: 181, 12: 365}

// The month-scale forms of the lower row, from the most to the least detailed: every month's
// abbreviation, every month's initial, then the abbreviation of the first month of each
// quarter, half year or year. The first whose widest label fits the shortest whole period
// is used for the whole row.
const PERIOD_FORMS = [
	{months: 1, initial: false},
	{months: 1, initial: true},
	{months: 3, initial: false},
	{months: 6, initial: false},
	{months: 12, initial: false},
] as const

// A whole month must show its label for the month row to be used.
const SHORTEST_MONTH_DAYS = SHORTEST_PERIOD_DAYS[1]

export interface HeaderText {
	// "December 2026"
	monthName: (date: Date) => string
	// "Dec"
	monthAbbreviation: (date: Date) => string
	weekday: (date: Date) => string
}

export interface HeaderMeasures {
	// The upper row's tab labels, and how much of a tab its border and padding take with the
	// normal and the tight padding.
	tabLabel: MeasureText
	tabChrome: number
	tabTightChrome: number
	// The lower row's labels: day numbers and period labels share a font, weekdays are smaller.
	lowerLabel: MeasureText
	weekday: MeasureText
}

// A column tab of the upper row: a month or a year. One with no text draws no frame.
export interface HeaderTab extends TimeSegment {
	text: string
	tight: boolean
}

// A period of the lower row on the month scale: a month, quarter, half year or year.
export interface HeaderPeriod extends TimeSegment {
	text: string
	lastDate: Date
}

export type HeaderLayout =
	| {scale: 'days', tabs: HeaderTab[], dayNumbers: boolean[], weekdays: string[]}
	| {scale: 'months', tabs: HeaderTab[], periods: HeaderPeriod[], monthsPerPeriod: number}

// The tab's first candidate that fits with the normal padding, else its last with the tight
// padding, else nothing.
function fitTab(segment: TimeSegment, candidates: string[], measures: HeaderMeasures): HeaderTab {
	const text = fitMonthLabel(candidates, segment.width, measures.tabLabel, measures.tabChrome)
	if (text) return {...segment, text, tight: false}
	const tight = fitMonthLabel(candidates.slice(-1), segment.width, measures.tabLabel, measures.tabTightChrome)
	return {...segment, text: tight, tight: Boolean(tight)}
}

// Months over days: each month tab shows its full name, else its abbreviation; the days show
// numbers and weekdays at one step for the row. Used while every whole month keeps a label and
// the day numbers show at least every second Monday; otherwise null.
function daysScale(dates: Date[], dayWidth: number, text: HeaderText, measures: HeaderMeasures): HeaderLayout | null {
	const tabs = monthSegments(dates, dayWidth)
		.map(segment => fitTab(segment, [text.monthName(segment.date), text.monthAbbreviation(segment.date)], measures))
	if (!tabs.some(tab => tab.text) || tabs.some(tab => !tab.text && tab.dayCount >= SHORTEST_MONTH_DAYS)) return null

	const dayNumbers = dayNumbersShown(
		dates.map(date => ({dayNumberText: String(date.getDate()), dayOfWeek: date.getDay()})),
		dayWidth,
		measures.lowerLabel,
	)
	if (!dayNumbers.some(Boolean)) return null

	const weekdays = weekdayLabelsShown(dates.map(text.weekday), dayWidth, measures.weekday, dayNumbers)
	return {scale: 'days', tabs, dayNumbers, weekdays}
}

// Years over months: each year tab shows the year, and the lower row the first of
// PERIOD_FORMS that fits. A period shows its label only when it starts with its own first
// month and the label fits inside it, so partial periods at the range ends stay blank.
function monthsScale(dates: Date[], dayWidth: number, text: HeaderText, measures: HeaderMeasures): HeaderLayout {
	const tabs = segmentDays(dates, dayWidth, date => String(date.getFullYear()))
		.map(segment => fitTab(segment, [String(segment.date.getFullYear())], measures))

	const labelOf = (date: Date, initial: boolean) => {
		const abbreviation = text.monthAbbreviation(date)
		return initial ? abbreviation.charAt(0) : abbreviation
	}
	const form = PERIOD_FORMS.find(({months, initial}) => {
		const widest = Math.max(...Array.from({length: 12 / months}, (_, index) => measures.lowerLabel(labelOf(new Date(2000, index * months, 1), initial))))
		return widest + LABEL_GAP <= SHORTEST_PERIOD_DAYS[months] * dayWidth
	}) ?? PERIOD_FORMS[PERIOD_FORMS.length - 1]

	const periods = segmentDays(dates, dayWidth, date => `${date.getFullYear()}-${Math.floor(date.getMonth() / form.months)}`)
		.map((segment, index, segments) => {
			const next = segments[index + 1]
			const lastDate = next
				? new Date(next.date.getFullYear(), next.date.getMonth(), next.date.getDate() - 1)
				: dates[dates.length - 1]
			const label = segment.date.getMonth() % form.months === 0 ? labelOf(segment.date, form.initial) : ''
			const fits = label !== '' && measures.lowerLabel(label) + LABEL_GAP <= segment.width
			return {...segment, lastDate, text: fits ? label : ''}
		})
	return {scale: 'months', tabs, periods, monthsPerPeriod: form.months}
}

// The header for a range of days `dayWidth` pixels wide each: the day scale while it reads,
// else the month scale.
export function ganttHeaderLayout(dates: Date[], dayWidth: number, text: HeaderText, measures: HeaderMeasures): HeaderLayout {
	return daysScale(dates, dayWidth, text, measures) ?? monthsScale(dates, dayWidth, text, measures)
}
