import {useRoute, useRouter} from 'vue-router'

import {closeWindow} from '@/router/windowOpener'

// Leaves a dialog or page for the window it was opened over. Entered directly (new tab, bookmark), it closes
// into the zone it belongs to, or the Overview.
export function useGoBack() {
	const router = useRouter()
	const route = useRoute()

	return function goBack() {
		const projectId = Number(route.params.projectId)
		return closeWindow(router, projectId
			? {name: 'project.index', params: {projectId}}
			: {name: 'home'})
	}
}
