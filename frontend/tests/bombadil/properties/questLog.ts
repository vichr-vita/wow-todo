// The two pages of the quest log belong together: the parchment on the right shows the
// quest highlighted in the list on the left.
import {always} from '@antithesishq/bombadil'
import {settled} from '../checkpoint.ts'
import {questLog} from '../models.ts'

// In a settled quest log exactly one listed quest is highlighted and the parchment carries
// its title; an empty log has an empty parchment. A parchment that still shows an abandoned
// or renamed quest, or a list without a highlight, breaks this.
export const parchmentShowsSelectedQuest = always(() => {
	const log = questLog.current
	// A collapsed zone hides its quests, the selected one included.
	if (!settled() || log === null || log.collapsedZones > 0) {
		return true
	}
	if (log.lines.length === 0) {
		return log.parchmentTitle === null
	}
	const [selected, ...others] = log.selected
	return selected !== undefined
		&& others.length === 0
		&& log.parchmentTitle === log.lines.find(quest => quest.id === selected)?.title
})
