// Measures and lays out the quest names printed on and beside gantt bars.

let measureCtx: CanvasRenderingContext2D | null | undefined

// The pixel width of a bar label in the .gantt-bar-text font. Callers that lay text out
// before the web fonts load should re-run once `document.fonts.ready` resolves.
export function measureLabel(text: string): number {
	if (measureCtx === undefined) {
		measureCtx = document.createElement('canvas').getContext('2d')
	}
	if (!measureCtx) {
		return text.length * 8
	}
	const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
	// Must match .gantt-bar-text font-size
	measureCtx.font = `${rootFontSize * 0.85}px ${getComputedStyle(document.body).fontFamily}`
	return measureCtx.measureText(text).width
}

// A quest's name as printed on the chart. A finished quest gets "(Complete)" after it, the
// way the quest log marks it; `doneText` is the translated "Complete".
export function questName(label: string, isDone: boolean | undefined, doneText: string): string {
	return isDone ? `${label} (${doneText})` : label
}

// Breaks a label into lines no wider than maxWidth, at spaces. A single word wider than
// the line keeps a line of its own rather than being cut.
export function wrapLabel(text: string, maxWidth: number): string[] {
	const lines: string[] = []
	let line = ''
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const candidate = line ? `${line} ${word}` : word
		if (line && measureLabel(candidate) > maxWidth) {
			lines.push(line)
			line = word
		} else {
			line = candidate
		}
	}
	if (line) {
		lines.push(line)
	}
	return lines
}

export const BAR_HEIGHT = 22
// The room a parent's collapse arrow takes before its name.
export const COLLAPSE_TOGGLE_WIDTH = 16
export const CAPTION_LINE_HEIGHT = 18
const CAPTION_TOP = 3

// The height of a gantt row and the top of its bar. A wide chart prints names on or beside
// the bars in a 40px row; a narrow one gives every row the same number of caption lines
// above its bar, so the rows stay even and the arrows and bands can count in rows.
export function ganttRowLayout(captionLineCount: number): {rowHeight: number, barY: number, captionTop: number} {
	if (captionLineCount === 0) {
		return {rowHeight: 40, barY: 9, captionTop: 0}
	}
	const barY = CAPTION_TOP + captionLineCount * CAPTION_LINE_HEIGHT + 3
	return {rowHeight: barY + BAR_HEIGHT + 6, barY, captionTop: CAPTION_TOP}
}
