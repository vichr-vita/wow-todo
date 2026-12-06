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
// Space kept between two neighbouring Monday numbers on a squeezed chart.
const MONDAY_NUMBER_GAP = 4

// Whether a day column prints its day number. A number that fits its own column always
// shows. On a squeezed chart only Mondays may show it, centred on the column and spilling
// into the empty columns beside it; then it must stay inside the timeline and clear of the
// next Monday's number.
export function showsDayNumber(
	dayNumberText: string,
	dayOfWeek: number,
	dayIndex: number,
	dayCount: number,
	dayWidth: number,
	measureText: MeasureText,
): boolean {
	const textWidth = measureText(dayNumberText)
	if (textWidth <= dayWidth) return true
	if (dayOfWeek !== MONDAY) return false

	const centre = (dayIndex + 0.5) * dayWidth
	const insideTimeline = centre - textWidth / 2 >= 0 && centre + textWidth / 2 <= dayCount * dayWidth
	return insideTimeline && DAYS_PER_WEEK * dayWidth >= textWidth + MONDAY_NUMBER_GAP
}
