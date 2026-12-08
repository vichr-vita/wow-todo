// The quest board's completing stage (the one with the check beside its title) and the
// done state of the quests go together: "Tasks moved here are marked done, and tasks
// marked done are moved here" (ProjectView.done_bucket_id).
import {always, next} from '@antithesishq/bombadil'
import {dragged, settled} from '../checkpoint.ts'
import {questBoard} from '../models.ts'

// A drag that moves a card into the completing stage completes the quest, and a drag that
// moves it out reopens it. Cards the drag left in their stage are not judged: the stage
// may have been given its role while it already held quests.
// The sequence is drag -> settle (see checkpoint.ts).
export const doneStageCompletesQuests = always(() => {
	const before = questBoard.current
	if (before === null) {
		return true
	}
	return next(() => !dragged() || next(() => {
		const after = questBoard.current
		if (!settled() || after === null || after.url !== before.url) {
			return true
		}
		const completing = after.stages.find(stage => stage.completes)?.id
		if (completing === undefined || completing !== before.stages.find(stage => stage.completes)?.id) {
			return true
		}
		return after.stages.every(stage => stage.cards.every(card => {
			const from = before.stages.find(candidate => candidate.cards.some(other => other.id === card.id))?.id
			if (from === undefined || from === stage.id) {
				return true
			}
			return stage.id === completing ? card.done : from !== completing || !card.done
		}))
	}))
})
