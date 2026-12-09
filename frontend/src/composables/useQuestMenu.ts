import {shallowRef} from 'vue'

import type {Task as ITask} from '@/client/generated'
import {contextMenuPoint, type MenuPoint} from '@/helpers/contextMenu'

// The kanban board a quest was right-clicked on, so its menu can move the card between columns.
export interface QuestMenuBoard {
	projectId: number
	viewId: number
	buckets: {id: number, title: string}[]
	currentBucketId: number | undefined
}

export interface QuestMenuRequest {
	task: ITask
	point: MenuPoint
	// The row, card or bar the menu acts on; it is marked while the menu is open.
	target: HTMLElement | null
	board?: QuestMenuBoard
}

// The one open request for the app-wide quest menu that QuestContextMenu renders.
export const questMenuRequest = shallowRef<QuestMenuRequest | null>(null)
// How many QuestContextMenu instances are mounted; without one the browser keeps its own menu.
export const questMenuHost = {mounted: 0}

// Opens the quest menu for a `contextmenu` event on a quest row, card or bar. Returns false when the
// browser's own menu should open instead (Shift held, text selected, an editable field).
export function openQuestMenu(task: ITask, event: MouseEvent, options: {board?: QuestMenuBoard} = {}): boolean {
	const point = questMenuHost.mounted > 0 ? contextMenuPoint(event) : null
	if (point === null) {
		return false
	}
	event.preventDefault()
	event.stopPropagation()
	questMenuRequest.value = {
		task,
		point,
		target: event.currentTarget instanceof HTMLElement ? event.currentTarget : null,
		board: options.board,
	}
	return true
}
