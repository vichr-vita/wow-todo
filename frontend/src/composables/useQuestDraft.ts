import {computed} from 'vue'
import {useRoute} from 'vue-router'
import {useSessionStorage} from '@vueuse/core'

// The unsent "Accept a new quest" text of the current zone (or the Overview), shared by the
// list, kanban and Gantt edit boxes. It is kept for the browser session, so a window closed
// with Escape keeps what was typed, as a game edit box does. Bind it with v-model and set it
// to '' once the quest is accepted.
export function useQuestDraft() {
	const route = useRoute()
	const drafts = useSessionStorage<Record<string, string>>('wow-quest-drafts', {})
	const key = computed(() => String(route.params.projectId ?? route.name ?? ''))
	return computed({
		get: () => drafts.value[key.value] ?? '',
		set: (value: string) => {
			const {[key.value]: _previous, ...others} = drafts.value
			drafts.value = value === '' ? others : {...others, [key.value]: value}
		},
	})
}
