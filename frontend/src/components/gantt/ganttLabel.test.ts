import {describe, it, expect} from 'vitest'

import {measureLabel, wrapLabel} from './ganttLabel'

describe('wrapLabel', () => {
	it('keeps every word and fits each line in the width', () => {
		const text = 'Bandit Camps in the Moonbrook Hills of Westfall'
		const maxWidth = measureLabel('Bandit Camps in')

		const lines = wrapLabel(text, maxWidth)

		expect(lines.join(' ')).toBe(text)
		expect(lines.length).toBeGreaterThan(1)
		for (const line of lines) {
			expect(measureLabel(line)).toBeLessThanOrEqual(maxWidth)
		}
	})

	it('gives a word wider than the line a line of its own instead of cutting it', () => {
		expect(wrapLabel('Go Thunderbluffian now', measureLabel('Go'))).toEqual(['Go', 'Thunderbluffian', 'now'])
	})
})
