import {computed, toValue, type MaybeRefOrGetter} from 'vue'
import {textures} from '../../scripts/wow-assets/manifest.json'

import {useAuthStore} from '@/stores/auth'
import {useUpdateFrontendSettingsMutation} from '@/client/queries/account'

// Every item icon the asset script extracts can mark a zone or saved filter.
export const PROJECT_ICONS: readonly string[] = textures
	.filter(texture => texture.startsWith('icons/'))
	.map(texture => texture.slice('icons/'.length))

const knownIcons = new Set(PROJECT_ICONS)

export function projectIconUrl(icon: string) {
	return `/wow/textures/icons/${icon}.png`
}

// The icon the player picked for a project, or undefined when there is none.
// Used by the sidebar, the zone cards and the edit forms.
export function useProjectIcon(projectId: MaybeRefOrGetter<number>) {
	const authStore = useAuthStore()
	return computed(() => {
		const icon = authStore.settings.frontend_settings.project_icons[toValue(projectId)]
		return typeof icon === 'string' && knownIcons.has(icon) ? icon : undefined
	})
}

// Saves a project's icon to the player's settings; null removes it. Only accounts have
// settings, so link shares get canSave false.
export function useSaveProjectIcon() {
	const authStore = useAuthStore()
	const updateFrontendSettings = useUpdateFrontendSettingsMutation()

	async function saveProjectIcon(projectId: number, icon: string | null) {
		const session = authStore.session
		if (!session) {
			throw new Error('Saving a project icon needs a signed in account')
		}
		await updateFrontendSettings.mutateAsync({
			id: session.id,
			type: session.type,
			// The whole map, because the optimistic update replaces it rather than merging.
			frontendSettings: {
				project_icons: {
					...authStore.settings.frontend_settings.project_icons,
					[projectId]: icon,
				},
			},
		})
	}

	return {
		canSave: computed(() => authStore.authUser),
		saveProjectIcon,
	}
}
