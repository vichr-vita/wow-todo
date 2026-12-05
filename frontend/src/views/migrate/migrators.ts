import type {MigrationKind, MigrationProvider} from '@/client/queries/migration'

interface MigratorBase {
	id: MigrationProvider
	name: string
}

// Classic item icons stand in for the services' brand logos, one per way of importing.
export const MIGRATION_KIND_ICONS: Record<MigrationKind, string> = {
	file: '/wow/textures/icons/inv_crate_01.png',
	oauth: '/wow/textures/icons/inv_misc_key_03.png',
	credentials: '/wow/textures/icons/inv_scroll_03.png',
	csv: '/wow/textures/icons/inv_misc_note_01.png',
}

export type Migrator =
	| MigratorBase & {kind: Exclude<MigrationKind, 'credentials'>}
	| MigratorBase & {kind: 'credentials', defaultUrl?: string, tokenOnly?: boolean}

export const MIGRATORS = {
	todoist: {
		id: 'todoist',
		name: 'Todoist',
		kind: 'oauth',
	},
	trello: {
		id: 'trello',
		name: 'Trello',
		kind: 'oauth',
	},
	'microsoft-todo': {
		id: 'microsoft-todo',
		name: 'Microsoft Todo',
		kind: 'oauth',
	},
	'vikunja-file': {
		id: 'vikunja-file',
		// This app's own export file; the quest log skin names it after itself.
		name: 'Quest Log Export',
		kind: 'file',
	},
	ticktick: {
		id: 'ticktick',
		name: 'TickTick',
		kind: 'file',
	},
	wekan: {
		id: 'wekan',
		name: 'WeKan ®',
		kind: 'file',
	},
	csv: {
		id: 'csv',
		name: 'CSV',
		kind: 'csv',
	},
	kaneo: {
		id: 'kaneo',
		name: 'Kaneo',
		kind: 'credentials',
		defaultUrl: 'https://cloud.kaneo.app',
		tokenOnly: true,
	},
	planka: {
		id: 'planka',
		name: 'Planka',
		kind: 'credentials',
	},
} as const satisfies Record<MigrationProvider, Migrator>

export type MigrationProviderOfKind<K extends MigrationKind> = {
	[P in MigrationProvider]: typeof MIGRATORS[P]['kind'] extends K ? P : never
}[MigrationProvider]

export function isMigratorOfKind<K extends MigrationKind>(
	provider: MigrationProvider,
	kind: K,
): provider is MigrationProviderOfKind<K> {
	return MIGRATORS[provider].kind === kind
}
