// Keeps a horizontal extent drawn from quest dates inside the timeline.

// Limits a band to [0, totalWidth], so a quest that starts before or runs past the range
// never makes the chart wider than the days it shows.
export function clampToTimeline(left: number, width: number, totalWidth: number): {left: number, width: number} {
	const start = Math.min(Math.max(left, 0), totalWidth)
	const end = Math.min(Math.max(left + width, 0), totalWidth)
	return {left: start, width: end - start}
}
