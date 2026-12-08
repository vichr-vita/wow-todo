// What the quest views show, read from the DOM. Property modules compare these snapshots
// across a reload, across views and across a drag.
//
// Each cell is null whenever its view is not on screen or has not finished loading, so a
// property never compares a half-drawn view.
import {extract} from '@antithesishq/bombadil/browser'

// The part of Bombadil's state the readers need. A custom action has the same two objects.
export type Page = {
	document: Document
	window: Window
}

export type Quest = {
	id: number
	title: string
	done: boolean
}

// A spinner in the main content. `is-loading-small` on the sidebar is a size modifier that
// is always present, so the selector must not match it.
export const SPINNER = '#main-content .loader-container.is-loading'
// A system line (toast), drawn by Notification.vue.
export const TOAST = '.vue-notification-wrapper[data-id]'

// The API's default page size. A list that long may continue on a page the view has not loaded.
const PAGE_SIZE = 50
// ProjectKanban.vue loads a stage 25 quests at a time, the rest as the stage scrolls.
const STAGE_PAGE_SIZE = 25

// A quest line drawn by SingleTaskInProject.vue. Subtasks nest inside their parent's
// wrapper, so the line is the wrapper's own `.task` child.
function questLine(wrapper: HTMLElement): Quest {
	const line = wrapper.querySelector(':scope > .task')
	return {
		id: Number(wrapper.dataset.taskId),
		title: line?.querySelector('.task-link')?.textContent?.trim() ?? '',
		done: line?.querySelector(':scope > .tasktext.done') !== null,
	}
}

// The quest log (ProjectList.vue) of one zone: the list page on the left, the parchment
// with the selected quest on the right. Null on a saved filter, which mixes zones, and on
// a route window such as /projects/2/settings/share, which draws over the log.
function readQuestLog(state: Page) {
	const log = state.document.querySelector('.quest-log')
	const route = /^\/projects\/(\d+)\/\d+$/.exec(state.window.location.pathname)
	if (!log || !route || log.classList.contains('is-loading')) {
		return null
	}
	const wrappers = [...log.querySelectorAll<HTMLElement>('.quest-log__quests [data-task-id]')]
	const selected = wrappers.filter(wrapper => wrapper.querySelector(':scope > .task.is-selected') !== null)
	return {
		url: state.window.location.pathname + state.window.location.search,
		zone: Number(route[1]),
		// Sort, filter, search and page all live in the query string (useTaskList.ts).
		unfiltered: state.window.location.search === '',
		lines: wrappers.map(questLine),
		// "Quests: N" in the band above the list.
		count: Number(log.querySelector('.quest-log__count span')?.textContent),
		zoneHeaders: log.querySelectorAll('.quest-log__zone').length,
		// A collapsed zone hides its quests, and a reload expands it again.
		collapsedZones: log.querySelectorAll('.quest-log__zone[aria-expanded="false"]').length,
		pages: log.querySelectorAll('.pagination-link').length,
		// The accept box is missing in an archived or read-only zone.
		writable: log.querySelector('.quest-log__add') !== null,
		selected: selected.map(wrapper => Number(wrapper.dataset.taskId)),
		parchmentTitle: log.querySelector('.quest-log__detail-page .quest-detail__title')?.textContent?.trim() ?? null,
	}
}
export const questLog = extract(readQuestLog)

// The quest board (ProjectKanban.vue) of one zone: its stages in order, each with its cards in order.
function readQuestBoard(state: Page) {
	const board = state.document.querySelector('.kanban-view .kanban')
	const route = /^\/projects\/(\d+)\/\d+$/.exec(state.window.location.pathname)
	if (!board || !route || board.classList.contains('is-loading')) {
		return null
	}
	const stages = [...board.querySelectorAll<HTMLElement>('li.bucket[data-bucket-id]')].map(stage => ({
		id: Number(stage.dataset.bucketId),
		// The check beside the title marks the stage that completes the quests dropped into it.
		completes: stage.querySelector('.done-check') !== null,
		cards: [...stage.querySelectorAll<HTMLElement>('li.task-item[data-task-id]')].map((card): Quest => ({
			id: Number(card.dataset.taskId),
			title: card.querySelector('.kanban-card__title-link')?.textContent?.trim() ?? '',
			done: card.querySelector('.kanban-card.is-done') !== null,
		})),
	}))
	return {
		url: state.window.location.pathname + state.window.location.search,
		zone: Number(route[1]),
		unfiltered: state.window.location.search === '',
		stages,
		// A full stage may hold more quests than it has loaded.
		complete: stages.every(stage => stage.cards.length < STAGE_PAGE_SIZE),
		// "New Stage" is missing in an archived or read-only zone.
		writable: board.querySelector('.new-bucket') !== null,
	}
}
export const questBoard = extract(readQuestBoard)

// The Overview's "Current Quests" (ShowTasks.vue on /): every open quest of every zone.
// Null on Upcoming, which is the same list cut down to a date range.
function readOverview(state: Page) {
	const frame = state.document.querySelector('.home .show-tasks-frame')
	if (!frame || state.window.location.pathname !== '/') {
		return null
	}
	const list = frame.querySelector('.quest-list')
	// Without a list the frame shows either the empty state or a spinner.
	if (list ? list.classList.contains('is-loading') : frame.querySelector('.no-quests') === null) {
		return null
	}
	const lines = [...frame.querySelectorAll<HTMLElement>('.quest-list [data-task-id]')].map(wrapper => {
		const zone = /^\/projects\/(\d+)$/.exec(wrapper.querySelector('a.task-project')?.getAttribute('href') ?? '')
		return {...questLine(wrapper), zone: zone ? Number(zone[1]) : null}
	})
	const label = frame.querySelector('.quest-count__label')?.textContent ?? ''
	return {
		url: state.window.location.pathname + state.window.location.search,
		// A label filter arrives as ?labels=.
		unfiltered: state.window.location.search === '',
		lines,
		// "Quests: N" above the list.
		count: Number((frame.querySelector('.quest-count')?.textContent ?? '').replace(label, '')),
		complete: lines.length < PAGE_SIZE,
	}
}
export const overview = extract(readOverview)

// The quests on screen as one comparable string, or null when no quest view is drawn.
// checkpoint.ts uses it to notice that a view changed.
export function questsShown(page: Page): string | null {
	const quests = readQuestLog(page)?.lines ?? readQuestBoard(page)?.stages ?? readOverview(page)?.lines
	return quests ? JSON.stringify(quests) : null
}

// True on a view some property can compare, which is where a checkpoint is worth its time.
export const onQuestView = () => questLog.current !== null || questBoard.current !== null || overview.current !== null

export function sameQuests(a: Quest[], b: Quest[]): boolean {
	return a.length === b.length
		&& a.every((quest, i) => quest.id === b[i]?.id && quest.title === b[i]?.title && quest.done === b[i]?.done)
}
