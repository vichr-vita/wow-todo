import {PRIORITIES} from '@/constants/priorities'

const DIFFICULTY_BY_PRIORITY: Record<number, string> = {
	[PRIORITIES.LOW]: 'trivial',
	[PRIORITIES.MEDIUM]: 'standard',
	[PRIORITIES.HIGH]: 'difficult',
	[PRIORITIES.URGENT]: 'verydifficult',
	[PRIORITIES.DO_NOW]: 'impossible',
}

// The `.wow-difficulty-*` colour class for a quest title. Completed quests read grey like
// trivial ones; an unset priority returns undefined so the title keeps the default quest gold.
export function difficultyClass(priority: number | null | undefined, done = false): string | undefined {
	if (done) {
		return 'wow-difficulty-trivial'
	}
	const difficulty = DIFFICULTY_BY_PRIORITY[priority ?? PRIORITIES.UNSET]
	return difficulty ? `wow-difficulty-${difficulty}` : undefined
}

const LABEL_KEY_BY_PRIORITY: Record<number, string> = {
	[PRIORITIES.UNSET]: 'task.priority.unset',
	[PRIORITIES.LOW]: 'task.priority.low',
	[PRIORITIES.MEDIUM]: 'task.priority.medium',
	[PRIORITIES.HIGH]: 'task.priority.high',
	[PRIORITIES.URGENT]: 'task.priority.urgent',
	[PRIORITIES.DO_NOW]: 'task.priority.doNow',
}

// The i18n key of the difficulty name ("Trivial" … "Impossible") for a priority.
export function difficultyLabelKey(priority: number | null | undefined): string {
	return LABEL_KEY_BY_PRIORITY[priority ?? PRIORITIES.UNSET] ?? LABEL_KEY_BY_PRIORITY[PRIORITIES.UNSET]
}

// The difficulty colour as a CSS value, for drawing (bars, fills); undefined for an unset priority.
export function difficultyColor(priority: number | null | undefined): string | undefined {
	const difficulty = DIFFICULTY_BY_PRIORITY[priority ?? PRIORITIES.UNSET]
	return difficulty ? `var(--wow-difficulty-${difficulty})` : undefined
}
