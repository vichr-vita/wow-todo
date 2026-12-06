import {useI18n} from 'vue-i18n'

function plainWords(name: string): string {
	const words = name.replaceAll('_', ' ').replaceAll('-', ' ')
	return words.charAt(0).toUpperCase() + words.slice(1)
}

// In-world names for the API's permission groups and rights ("tasks" is "Quests",
// "read_all" is "Look at all"), used by the key forge and the key ring.
// Unknown names fall back to plain words so a new backend route still shows up.
export function useApiTokenLabels() {
	const {t, te} = useI18n({useScope: 'global'})

	function groupLabel(group: string): string {
		const key = `user.settings.apiTokens.groups.${group}`
		return te(key) ? t(key) : plainWords(group)
	}

	function rightLabel(right: string): string {
		const key = `user.settings.apiTokens.rights.${right}`
		if (te(key)) return t(key)
		const importRight = /^(.+)_(migrate|status)$/.exec(right)
		if (importRight) {
			const source = plainWords(importRight[1].replace(/_file$/, ''))
			return t(`user.settings.apiTokens.rights.${importRight[2] === 'migrate' ? 'importFrom' : 'importStatus'}`, {source})
		}
		return plainWords(right)
	}

	return {groupLabel, rightLabel}
}
