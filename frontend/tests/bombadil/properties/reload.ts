// What a quest view shows is what the server stored: after the view has settled, a reload
// brings back the same quests in the same places. This is the "reload and check stored
// state" rule of .agents/docs/testing.md, stated once per view for every action sequence.
//
// The sequence is settle -> Reload -> awaitReload (see checkpoint.ts).
import {always, next} from '@antithesishq/bombadil'
import {reloadAwaited, reloaded, settled} from '../checkpoint.ts'
import {overview, questBoard, questLog, sameQuests, type Quest} from '../models.ts'

// A view that lists open quests keeps a quest completed in place on screen, struck through,
// until the view loads again: the quest log does, and so does the Overview under a quest
// opened from it. After a reload such a quest may be gone. An open one may not.
function withoutCompletedGone<Line extends Quest>(before: Line[], after: Quest[]): Line[] {
	const kept = new Set(after.map(quest => quest.id))
	return before.filter(quest => !quest.done || kept.has(quest.id))
}

// `view` returns what the view shows, or null while it is not in a state a reload must restore.
function survivesReload<View>(view: () => View | null, same: (before: View, after: View) => boolean) {
	return always(() => {
		const before = view()
		if (before === null || !settled()) {
			return true
		}
		// The checkpoint may visit another view instead of reloading.
		return next(() => !reloaded() || next(() => {
			if (!reloadAwaited()) {
				return true
			}
			const after = view()
			return after !== null && same(before, after)
		}))
	})
}

// The quest log lists the same quests in the same order with the same done state, and
// counts the same number of open ones. Reordering, completing, renaming, accepting and
// abandoning a quest all have to reach the server for this to hold.
export const questLogSurvivesReload = survivesReload(
	// A collapsed zone hides its quests, and a reload expands it again.
	() => questLog.current?.collapsedZones === 0 ? questLog.current : null,
	// A zone made in the app filters its quest log to open quests.
	(before, after) => before.url === after.url
		&& before.count === after.count
		&& sameQuests(withoutCompletedGone(before.lines, after.lines), after.lines),
)

// The quest board keeps every card in its stage, in its place, with its done state.
export const questBoardSurvivesReload = survivesReload(
	// A reload loads only the first page of a long stage.
	() => questBoard.current?.complete ? questBoard.current : null,
	(before, after) => before.url === after.url
		&& before.stages.length === after.stages.length
		&& before.stages.every((stage, i) => stage.id === after.stages[i]?.id
			&& stage.completes === after.stages[i].completes
			&& sameQuests(stage.cards, after.stages[i].cards)),
)

// The Overview lists the same open quests, each under the same zone. Its count is the
// length of that list, so it needs no check of its own.
export const overviewSurvivesReload = survivesReload(
	() => overview.current,
	(before, after) => {
		const lines = withoutCompletedGone(before.lines, after.lines)
		return before.url === after.url
			&& sameQuests(lines, after.lines)
			&& lines.every((line, i) => line.zone === after.lines[i]?.zone)
	},
)
