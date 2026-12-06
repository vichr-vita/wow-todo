import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import {createI18n} from 'vue-i18n'
import {createRouter, createMemoryHistory} from 'vue-router'
import {createPinia} from 'pinia'

import GanttChart from './GanttChart.vue'
import GanttTimelineHeader from './GanttTimelineHeader.vue'
import Nothing from '@/components/misc/Nothing.vue'
import en from '@/i18n/lang/en.json'
import {i18n as globalI18n} from '@/i18n'
import type {TaskResponse} from '@/client/queries/tasks'
import type {GanttFilters} from '@/views/project/helpers/useGanttFilters'

const i18n = createI18n({legacy: false, locale: 'en', messages: {en}})

// the dayjs locale sync reads the app-wide i18n instance, not the one installed on the wrapper
globalI18n.global.locale.value = 'en'
const router = createRouter({history: createMemoryHistory(), routes: [{path: '/', component: {template: '<div/>'}}]})

const FILTERS: GanttFilters = {
	projectId: 1,
	viewId: 1,
	dateFrom: '2026-08-01T00:00:00.000Z',
	dateTo: '2026-10-01T00:00:00.000Z',
	showTasksWithoutDates: false,
}

// A quest with the given dates, as the task list hands it to the chart.
function quest(id: number, dates: Partial<Pick<TaskResponse, 'start_date' | 'end_date' | 'due_date'>> = {}) {
	return {
		id,
		title: `Quest ${id}`,
		done: false,
		project_id: 1,
		related_tasks: {},
		start_date: null,
		end_date: null,
		due_date: null,
		...dates,
	} as unknown as TaskResponse
}

// Undated quests sit at these default dates, here a week after the filtered range.
const DEFAULT_START = '2026-10-10T00:00:00.000Z'
const DEFAULT_END = '2026-10-17T00:00:00.000Z'

function mountChart(isLoading: boolean, tasks: TaskResponse[] = [], filters: Partial<GanttFilters> = {}) {
	return mount(GanttChart, {
		shallow: true,
		props: {
			isLoading,
			filters: {...FILTERS, ...filters},
			tasks: new Map(tasks.map(task => [task.id, task])),
			defaultTaskStartDate: DEFAULT_START,
			defaultTaskEndDate: DEFAULT_END,
		},
		global: {
			plugins: [i18n, router, createPinia()],
		},
	})
}

describe('GanttChart.vue', () => {
	it('measures the day width once the chart replaces the loading state', async () => {
		const wrapper = mountChart(true)
		expect(wrapper.findComponent(GanttTimelineHeader).exists()).toBe(false)

		await wrapper.setProps({isLoading: false})

		expect(wrapper.findComponent(GanttTimelineHeader).props('dayWidthPixels')).toBeGreaterThan(0)
	})

	describe('empty message', () => {
		const inRange = quest(1, {start_date: '2026-08-10T00:00:00.000Z', end_date: '2026-08-20T00:00:00.000Z'})
		const outOfRange = quest(2, {start_date: '2026-12-01T00:00:00.000Z', end_date: '2026-12-05T00:00:00.000Z'})
		const undated = quest(3)

		it.each([
			['an empty zone', [], false],
			['an empty zone with undated quests shown', [], true],
			['only undated quests, hidden', [undated], false],
			['only quests outside the range', [outOfRange], true],
			['undated quests hidden next to a quest outside the range', [outOfRange, undated], false],
		])('shows for %s', (_, tasks, showTasksWithoutDates) => {
			const wrapper = mountChart(false, tasks, {showTasksWithoutDates})
			expect(wrapper.findComponent(Nothing).exists()).toBe(true)
		})

		it.each([
			['a quest in the range', [inRange, undated], false],
			['a quest in the range with undated quests shown', [inRange, undated], true],
			// The default dates (today) lie outside the chosen range, yet undated quests stay in view.
			['only undated quests, shown, in a range that excludes today', [undated], true],
			['undated quests shown next to a quest outside the range', [outOfRange, undated], true],
		])('hides for %s', (_, tasks, showTasksWithoutDates) => {
			const wrapper = mountChart(false, tasks, {showTasksWithoutDates})
			expect(wrapper.findComponent(Nothing).exists()).toBe(false)
		})

		it('waits for the quests to load', () => {
			const wrapper = mountChart(true)
			expect(wrapper.findComponent(Nothing).exists()).toBe(false)
		})
	})
})
