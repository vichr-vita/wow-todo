// Lays out the gantt timeline header so no part of it can widen the timeline, run past its
// ends or be cut: segment widths add up to the timeline width, and a label that does not
// fit is left out.

type MeasureText = (text: string) => number

export interface MonthSegment {
	key: string
	// The first day of the range that falls in this month.
	date: Date
	dayCount: number
	width: number
}

// Groups the range's days into one segment per calendar month. Each width is the distance
// between the segment's edges on the day grid, so the widths add up to the timeline width
// however few days a month has in the range.
export function monthSegments(dates: Date[], dayWidth: number): MonthSegment[] {
	const segments: MonthSegment[] = []
	for (const date of dates) {
		const key = `${date.getFullYear()}-${date.getMonth()}`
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
// Every how many weeks a Monday number shows, after every day and every second day.
const MONDAY_STRIDES = [1, 2, 4]

export interface HeaderDay {
	dayNumberText: string
	dayOfWeek: number
}

// Which day columns print their day number. The whole row follows one regular step, the
// smallest that leaves room for the widest number: every day, every second day, every
// Monday, then every second or fourth Monday. A number is centred on its column and may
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
