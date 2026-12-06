import {describe, it, expect} from 'vitest'

import {clampToTimeline} from './ganttBand'

describe('clampToTimeline', () => {
	it('keeps a band that already lies inside the timeline', () => {
		expect(clampToTimeline(20, 100, 300)).toEqual({left: 20, width: 100})
	})

	it('cuts a band that runs past the end at the end', () => {
		expect(clampToTimeline(200, 500, 300)).toEqual({left: 200, width: 100})
	})

	it('cuts a band that starts before the range at the start', () => {
		expect(clampToTimeline(-40, 100, 300)).toEqual({left: 0, width: 60})
	})

	it('cuts a band that spans the whole range to the timeline width', () => {
		expect(clampToTimeline(-40, 900, 300)).toEqual({left: 0, width: 300})
	})

	it('collapses a band entirely outside the timeline to nothing', () => {
		expect(clampToTimeline(400, 50, 300).width).toBe(0)
		expect(clampToTimeline(-80, 50, 300).width).toBe(0)
	})
})
