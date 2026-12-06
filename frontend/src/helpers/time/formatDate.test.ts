import {beforeEach, describe, expect, it, vi} from 'vitest'
import {createPinia, setActivePinia} from 'pinia'

import {dateIsValid, formatDate, formatDateSince, formatISO} from './formatDate'
import {useGlobalNow} from '@/composables/useGlobalNow'

// The real i18n module imports en.json through unplugin-vue-i18n's virtual module, which vitest cannot load.
vi.mock('@/i18n', async () => {
	const {default: dayjs} = await import('dayjs')
	const {default: relativeTime} = await import('dayjs/plugin/relativeTime')
	dayjs.extend(relativeTime)
	const messages: Record<string, string> = {'time.justNow': 'just now'}
	return {i18n: {global: {locale: {value: 'en'}, t: (key: string) => messages[key] ?? key}}}
})

describe('dateIsValid', () => {
	it.each([
		['a valid date', new Date('2021-02-06T12:00:00Z'), true],
		['a valid date string', '2021-02-06 12:00', true],
		['an invalid date', new Date('not a date'), false],
		['an unparseable string', 'not a date', false],
		['null', null, false],
		['undefined', undefined, false],
		['the api zero time', '0001-01-01T00:00:00Z', false],
	])('returns %s', (_name, date, expected) => {
		expect(dateIsValid(date)).toBe(expected)
	})
})

describe('formatISO', () => {
	it('formats a valid date', () => {
		expect(formatISO(new Date('2021-02-06T12:00:00Z'))).toBe('2021-02-06T12:00:00.000Z')
	})

	it.each([
		['an invalid date', new Date('not a date')],
		['null', null],
		['undefined', undefined],
		['the api zero time', '0001-01-01T00:00:00Z'],
	])('returns an empty string for %s', (_name, date) => {
		expect(formatISO(date)).toBe('')
	})
})

describe('formatDate', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
	})

	it('formats a valid date', () => {
		expect(formatDate(new Date(2021, 1, 6, 12, 0), 'YYYY-MM-DD')).toBe('2021-02-06')
	})

	it.each([
		['an invalid date', new Date('not a date')],
		['null', null],
		['undefined', undefined],
		['the api zero time', '0001-01-01T00:00:00Z'],
	])('returns an empty string for %s', (_name, date) => {
		expect(formatDate(date, 'YYYY-MM-DD')).toBe('')
	})
})

describe('formatDateSince', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
	})

	it.each([
		['a few seconds ago', -10_000],
		['slightly ahead of the lagging now', 30_000],
	])('returns "just now" for a date %s', (_name, offset) => {
		const {now} = useGlobalNow()
		expect(formatDateSince(new Date(now.value.getTime() + offset))).toBe('just now')
	})

	it('returns a relative time for older dates', () => {
		const {now} = useGlobalNow()
		expect(formatDateSince(new Date(now.value.getTime() - 5 * 60_000))).toBe('5 minutes ago')
	})

	// Picking "Tomorrow 17:00" shortly after midnight is ~40 hours away, which dayjs rounds to 2 days.
	it.each([
		['tomorrow evening, just after midnight', new Date(2026, 11, 6, 0, 40), new Date(2026, 11, 7, 17, 0), 'in a day'],
		['two days ahead, early morning', new Date(2026, 11, 6, 20, 0), new Date(2026, 11, 8, 2, 0), 'in 2 days'],
		['yesterday morning, late at night', new Date(2026, 11, 6, 23, 0), new Date(2026, 11, 5, 8, 0), 'a day ago'],
		['later today', new Date(2026, 11, 6, 9, 0), new Date(2026, 11, 6, 17, 0), 'in 8 hours'],
	])('counts calendar days for %s', (_name, current, date, expected) => {
		const {now} = useGlobalNow()
		now.value = current
		expect(formatDateSince(date)).toBe(expected)
	})
})
