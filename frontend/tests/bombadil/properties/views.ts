// The views of a zone agree with each other: the quest log, the quest board and the
// Overview are three readings of the same quests.
import {always, next} from '@antithesishq/bombadil'
import {settled, visited} from '../checkpoint.ts'
import {overview, questBoard, questLog} from '../models.ts'

type OpenQuests = {
	// The zone the view belongs to, or null for the Overview, which covers every zone.
	zone: number | null
	open: {zone: number, id: number}[]
}

// The open quests the current view shows, or null when it may be showing only some of
// them: a filtered, paged or collapsed view, or a read-only zone, which the Overview leaves out.
function openQuestsShown(): OpenQuests | null {
	const log = questLog.current
	if (log !== null) {
		return log.unfiltered && log.writable && log.zoneHeaders <= 1 && log.collapsedZones === 0 && log.pages <= 1
			? {zone: log.zone, open: log.lines.filter(quest => !quest.done).map(quest => ({zone: log.zone, id: quest.id}))}
			: null
	}
	const board = questBoard.current
	if (board !== null) {
		return board.unfiltered && board.writable && board.complete
			? {
				zone: board.zone,
				open: board.stages.flatMap(stage => stage.cards)
					.filter(quest => !quest.done)
					.map(quest => ({zone: board.zone, id: quest.id})),
			}
			: null
	}
	const all = overview.current
	if (all !== null && all.unfiltered && all.complete) {
		const open = all.lines.flatMap(line => line.zone === null ? [] : [{zone: line.zone, id: line.id}])
		return open.length === all.lines.length ? {zone: null, open} : null
	}
	return null
}

function agree(before: OpenQuests, after: OpenQuests): boolean {
	const zone = before.zone ?? after.zone
	// Two Overviews are a reload's business, and two zones have nothing in common.
	if (zone === null || (after.zone ?? zone) !== zone) {
		return true
	}
	const idsOf = (view: OpenQuests) => view.open.filter(quest => quest.zone === zone).map(quest => quest.id).sort((a, b) => a - b)
	const [left, right] = [idsOf(before), idsOf(after)]
	return left.length === right.length && left.every((id, i) => id === right[i])
}

// Going from one view to another without changing anything shows the same open quests of
// the zone. Open quests only, because a view may be set to hide the completed ones.
// The sequence is settle -> visit (see checkpoint.ts).
export const viewsAgreeOnOpenQuests = always(() => {
	const before = openQuestsShown()
	if (before === null || !settled()) {
		return true
	}
	return next(() => {
		const after = openQuestsShown()
		return !visited() || after === null || agree(before, after)
	})
})

// "Quests: N" in the quest log counts the open quests the list shows. The Overview's
// count is the length of the list it renders, so there is nothing to compare there.
export const questCountMatchesList = always(() => {
	const log = questLog.current
	return !settled() || log === null || log.collapsedZones > 0 || log.pages > 1
		|| log.count === log.lines.filter(quest => !quest.done).length
})
