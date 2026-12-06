// Day ranges for DateRangeMenu: resolving its named presets and stepping a range back or forward.

import {parseDateMath} from '@/helpers/time/parseDateMath'

// A named entry of the range menu, as datemath with an exclusive end ('now/w' to 'now/w+1w').
export interface DateRangePreset {
	key: string
	label: string
	from: string
	to: string
}

// The first and the last day a range covers, both at local midnight.
export interface DayRange {
	start: Date
	end: Date
}

function startOfDay(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date: Date, days: number): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function toDayRange(start: Date, end: Date): DayRange {
	return {start: startOfDay(start), end: startOfDay(end)}
}

export function resolvePreset(preset: DateRangePreset, now = new Date()): DayRange | null {
	const start = parseDateMath(preset.from, now)
	const end = parseDateMath(preset.to, now)
	if (start === null || end === null) {
		return null
	}
	return toDayRange(start, new Date(end.getTime() - 1))
}

export function isSameDayRange(a: DayRange, b: DayRange): boolean {
	return a.start.getTime() === b.start.getTime() && a.end.getTime() === b.end.getTime()
}

// The range of the same length right before (-1) or after (+1) this one. Whole calendar
// months step by months, so "This Month" steps to the whole of next month.
export function stepDayRange(range: DayRange, direction: -1 | 1): DayRange {
	const {start, end} = range
	const dayAfterEnd = addDays(end, 1)
	if (start.getDate() === 1 && dayAfterEnd.getDate() === 1) {
		const months = (dayAfterEnd.getFullYear() - start.getFullYear()) * 12 + dayAfterEnd.getMonth() - start.getMonth()
		const newStart = new Date(start.getFullYear(), start.getMonth() + direction * months, 1)
		return {start: newStart, end: new Date(newStart.getFullYear(), newStart.getMonth() + months, 0)}
	}
	const days = Math.round((dayAfterEnd.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
	return {start: addDays(start, direction * days), end: addDays(end, direction * days)}
}
