import {describe, expect, it} from 'vitest'

import {relativeLuminance} from './colorIsDark'
import {readableOnDark} from './readableOnDark'

function luminance(hex: string) {
	const value = parseInt(hex.slice(1), 16)
	return relativeLuminance((value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff)
}

describe('readableOnDark', () => {
	it('keeps a colour that already reads on a dark frame', () => {
		expect(readableOnDark('#ffd100')).toBe('#ffd100')
	})

	it('lightens a dark red until it reads, keeping it red', () => {
		const lifted = readableOnDark('#a93226')
		expect(luminance(lifted)).toBeGreaterThanOrEqual(.35)
		const value = parseInt(lifted.slice(1), 16)
		expect((value >> 16) & 0xff).toBeGreaterThan((value >> 8) & 0xff)
	})
})
