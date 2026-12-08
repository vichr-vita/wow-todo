// Changes the explorer makes on purpose because random clicks and typing almost never
// produce them: dragging a card across the quest board, dragging a quest within the quest
// log, accepting a new quest, and completing or reopening the selected one. exploration.ts gives them
// a weight, and checkpoint.ts settles after each one.
import {
	actions,
	extract,
	registerCustomAction,
	weighted,
	type ActionTemplate,
	type Point,
} from '@antithesishq/bombadil/browser'

// The centre of the part of an element that is in the viewport, if a press there reaches
// the element. Nothing is dragged through a popup or to a point off screen, and a stage
// that is cut off by the window's edge still takes a drop.
function reachableCentre(document: Document, element: Element): Point | null {
	const rect = element.getBoundingClientRect()
	const left = Math.max(rect.left, 0)
	const top = Math.max(rect.top, 0)
	const right = Math.min(rect.right, document.documentElement.clientWidth)
	const bottom = Math.min(rect.bottom, document.documentElement.clientHeight)
	if (right <= left || bottom <= top) {
		return null
	}
	const centre = {x: (left + right) / 2, y: (top + bottom) / 2}
	const hit = document.elementFromPoint(centre.x, centre.y)
	return hit !== null && element.contains(hit) ? centre : null
}

// Clicks an element the way a user reaches it: scrolled into view, and only if a press on
// it lands. `click()` alone goes through a popup and through `pointer-events: none`,
// which a loading view sets.
function tap(document: Document, element: HTMLElement) {
	element.scrollIntoView({block: 'center', inline: 'center'})
	if (reachableCentre(document, element) !== null) {
		element.click()
	}
}

// Bombadil's headless Chromium reports no hover and no fine pointer, so the board runs as
// on a touch device: SortableJS in fallback mode, each card dragged by its `.handle`. A
// real mouse drag from the handle moves the card there. With a fine pointer the board uses
// native drag and drop, which a mouse drag does not start; the cards then have no handle
// and this generator offers nothing.
const boardGrips = extract(state => [...state.document.querySelectorAll('.kanban-view li.bucket:not(.is-collapsed)')]
	.map(stage => {
		// Dropping on the footer puts the card at the end of the stage. The completing stage
		// has no footer, so the drop goes on its list.
		const target = stage.querySelector('.bucket-footer') ?? stage.querySelector('ul.tasks')
		return {
			// The check beside the title marks the stage that completes the quests dropped into it.
			completes: stage.querySelector('.done-check') !== null,
			end: target ? reachableCentre(state.document, target) : null,
			cards: [...stage.querySelectorAll('li.task-item')].map(card => {
				const handle = card.querySelector('.handle')
				return {
					grip: handle ? reachableCentre(state.document, handle) : null,
					centre: reachableCentre(state.document, card),
				}
			}),
		}
	}))

type Grips = (typeof boardGrips)['current']

function boardDragsTo(targets: (stage: Grips[number], card: Grips[number]['cards'][number]) => (Point | null)[]) {
	return actions(() => boardGrips.current.flatMap(stage => stage.cards.flatMap(card => {
		const from = card.grip
		return from === null ? [] : targets(stage, card)
			.flatMap((to): ActionTemplate[] => to === null ? [] : [{MouseDrag: {from, to, steps: 12, delayMillis: 30}}])
	})))
}

// A card into another stage, or onto another card of its own stage. Drags into the
// completing stage get their own share: as one stage among three they came up about once
// in five minutes, too rarely to check what completing does.
export const boardDrags = weighted([
	[2, boardDragsTo(source => boardGrips.current.filter(stage => stage !== source).map(stage => stage.end))],
	[2, boardDragsTo(source => boardGrips.current.filter(stage => stage !== source && stage.completes).map(stage => stage.end))],
	[1, boardDragsTo((source, card) => source.cards.filter(other => other !== card).map(other => other.centre))],
])

// The quest log uses SortableJS's native drag and drop, which starts only from a browser
// drag gesture that Bombadil cannot make. This action sends the same events instead. The
// press is held before the drag because the log's Sortable waits 400 ms (ProjectList.vue).
const dragQuest = registerCustomAction('dragQuest', async (document, window, source: number, target: number) => {
	const row = (id: number) => document.querySelector<HTMLElement>(`.quest-log__quests ul.tasks > [data-task-id="${id}"]`)
	const from = row(source)
	const to = row(target)
	if (!from || !to) {
		throw new Error(`quest ${source} or ${target} is not in the log`)
	}
	// Synthetic events ignore `pointer-events: none`, which a loading log sets.
	if (reachableCentre(document, from) === null || reachableCentre(document, to) === null) {
		return
	}
	const pause = (millis: number) => new Promise(resolve => window.setTimeout(resolve, millis))
	const at = (element: HTMLElement) => {
		const {left, top, width, height} = element.getBoundingClientRect()
		return {clientX: left + width / 2, clientY: top + height / 2}
	}
	const dataTransfer = new DataTransfer()
	const event = {bubbles: true, cancelable: true, composed: true, view: window, button: 0, buttons: 1}
	from.dispatchEvent(new PointerEvent('pointerdown', {...event, pointerType: 'mouse', isPrimary: true, ...at(from)}))
	await pause(500)
	from.dispatchEvent(new DragEvent('dragstart', {...event, dataTransfer, ...at(from)}))
	await pause(50)
	to.dispatchEvent(new DragEvent('dragenter', {...event, dataTransfer, ...at(to)}))
	to.dispatchEvent(new DragEvent('dragover', {...event, dataTransfer, ...at(to)}))
	await pause(250)
	to.dispatchEvent(new DragEvent('drop', {...event, dataTransfer, ...at(to)}))
	from.dispatchEvent(new DragEvent('dragend', {...event, dataTransfer, ...at(to)}))
})

// The quests of the first zone that can be reordered. Sorting by anything but the manual
// order disables the drag (`dragging-disabled`).
const reorderableQuests = extract(state => {
	const list = state.document.querySelector('.quest-log__quests ul.tasks:not(.dragging-disabled)')
	return [...list?.querySelectorAll<HTMLElement>(':scope > [data-task-id]') ?? []]
		.slice(0, 12)
		.map(row => Number(row.dataset.taskId))
})

export const questLogDrags = actions(() => reorderableQuests.current.flatMap(source => reorderableQuests.current
	.filter(target => target !== source)
	.map(target => dragQuest(source, target))))

// Typing a title and then pressing the add button takes three random actions in a row,
// which a five-minute run did not produce once. Titles are plain words, so quick add
// magic leaves them alone.
const addQuest = registerCustomAction('addQuest', async (document, window, title: string) => {
	const box = document.querySelector<HTMLTextAreaElement>('.quest-log__add textarea')
	const button = document.querySelector<HTMLButtonElement>('.quest-log__add .add-task-button')
	if (!box || !button) {
		throw new Error('the quest log has no add box')
	}
	box.focus()
	box.value = title
	box.dispatchEvent(new Event('input', {bubbles: true}))
	// The button is disabled until Vue has seen the title.
	await new Promise(resolve => window.setTimeout(resolve, 50))
	tap(document, button)
})

const canAddQuest = extract(state => state.document.querySelector('.quest-log__add textarea') !== null)

export const questAdds = actions(() => canAddQuest.current
	? ['Scout the pass', 'Mend the nets', 'Feed the gryphons'].map(title => addQuest(title))
	: [])

// Completes or reopens the selected quest with the button under the parchment. Bombadil's
// browser counts as a touch device, where a quest line has no check, and its own clicks
// found that button about once a minute.
const COMPLETE = '.quest-log__action.is-complete'
const toggleSelectedQuest = registerCustomAction('toggleSelectedQuest', async document => {
	const button = document.querySelector<HTMLButtonElement>(COMPLETE)
	if (!button) {
		throw new Error('the quest log has no complete button')
	}
	tap(document, button)
})

const canToggleSelectedQuest = extract(state => state.document.querySelector(`${COMPLETE}:not(:disabled)`) !== null)

export const questToggles = actions(() => canToggleSelectedQuest.current ? [toggleSelectedQuest()] : [])
