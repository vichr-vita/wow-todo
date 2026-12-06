// Decides which labels of the gantt timeline header fit, so none of them can widen the
// timeline, run past its ends or be cut. A label that does not fit is left out.

type MeasureText = (text: string) => number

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
// Every how many weeks a Monday number shows, from the finest to the coarsest rule.
const MONDAY_STRIDES = [1, 2, 4]

export interface HeaderDay {
	dayNumberText: string
	dayOfWeek: number
}

// Which day columns print their day number. The whole row follows one rule, so it never
// reads as a run of jammed numbers followed by gaps: every day when the widest number fits
// a column with a gap, else only Mondays, else every second or fourth Monday, else none.
// A Monday number is centred on its column and spills into the empty columns beside it,
// so it must stay inside the timeline and clear of the next shown number.
export function dayNumbersShown(days: HeaderDay[], dayWidth: number, measureText: MeasureText): boolean[] {
	const widest = Math.max(0, ...days.map(day => measureText(day.dayNumberText)))
	if (widest + LABEL_GAP <= dayWidth) return days.map(() => true)

	const timelineWidth = days.length * dayWidth
	const mondays = days.flatMap((day, index) => day.dayOfWeek === MONDAY ? [index] : [])
	for (const stride of MONDAY_STRIDES) {
		if (stride * DAYS_PER_WEEK * dayWidth < widest + LABEL_GAP) continue
		const shown = new Set(mondays.filter((_, order) => order % stride === 0).filter(index => {
			const half = measureText(days[index].dayNumberText) / 2
			const centre = (index + 0.5) * dayWidth
			return centre - half >= 0 && centre + half <= timelineWidth
		}))
		return days.map((_, index) => shown.has(index))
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
