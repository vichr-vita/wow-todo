<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {useNow} from '@vueuse/core'
import XButton from '@/components/input/Button.vue'
import {useQuery} from '@tanstack/vue-query'
import {apiTokenRoutesQuery, useCreateApiTokenMutation} from '@/client/queries/apiTokens'
import type {ApiTokenWritable} from '@/client/generated'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import {MILLISECONDS_A_DAY} from '@/constants/date'
import Datepicker from '@/components/input/Datepicker.vue'
import FormField from '@/components/input/FormField.vue'
import type {ApiToken as IApiToken} from '@/client/generated'
import type {ApiTokenRoutes, ApiTokenPreset} from '@/helpers/apiToken'
import {parseScopesFromQuery} from '@/helpers/parseScopesFromQuery'
import {useApiTokenLabels} from './useApiTokenLabels'

type IApiPermission = NonNullable<IApiToken['permissions']>
type ApiTokenDraft = ApiTokenWritable & {
	title: string,
	permissions: IApiPermission,
}

const props = withDefaults(defineProps<{
	ownerId?: number,
	initialTitle?: string,
	initialScopes?: string,
	// The preset that `initialScopes` amounts to, shown as already chosen.
	initialPreset?: string,
	routes?: ApiTokenRoutes,
	presets?: ApiTokenPreset[],
	lockedScopes?: IApiPermission,
}>(), {
	ownerId: undefined,
	initialTitle: '',
	initialScopes: '',
	initialPreset: undefined,
	routes: undefined,
	presets: undefined,
	lockedScopes: () => ({}),
})

const emit = defineEmits<{
	created: [token: IApiToken]
	cancel: []
}>()

const createMutation = useCreateApiTokenMutation()
const {data: routesData} = useQuery(computed(() => ({...apiTokenRoutesQuery(), enabled: props.routes === undefined})))
const now = useNow({interval: 60_000})

const DEFAULT_EXPIRY_DAYS = 30

function expiryDateIn(days: number) {
	return new Date(Date.now() + days * MILLISECONDS_A_DAY)
}

function otherGroupLast<T>([a]: [string, T], [b]: [string, T]): number {
	if (a === 'other') return 1
	if (b === 'other') return -1
	return 0
}

const availableRoutes = computed<ApiTokenRoutes>(() => Object.fromEntries(
	Object.entries(props.routes ?? routesData.value ?? {}).sort(otherGroupLast),
))

function emptyDraft(): ApiTokenDraft {
	return {
		title: '',
		permissions: {},
	}
}

const newToken = ref(emptyDraft())
const newTokenExpiry = ref<string | number>(DEFAULT_EXPIRY_DAYS)
const newTokenExpiryCustom = ref<Date | null>(expiryDateIn(DEFAULT_EXPIRY_DAYS))

watch(newTokenExpiry, (value, oldValue) => {
	if (value === 'custom' && !isNaN(Number(oldValue))) {
		newTokenExpiryCustom.value = expiryDateIn(Number(oldValue))
	}
})
const newTokenPermissions = ref<Record<string, Record<string, boolean>>>({})
const newTokenPermissionsGroup = ref<Record<string, boolean>>({})
const newTokenTitleValid = ref(true)
const newTokenExpiryValid = ref(true)
const newTokenPermissionValid = ref(true)
const apiTokenTitle = ref()

const defaultPresets: ApiTokenPreset[] = [
	{
		id: 'readOnly',
		groups: {
			'*': ['read_one', 'read_all'],
		},
	},
	{
		id: 'tasks',
		groups: {
			'tasks': '*',
			'tasks_attachments': '*',
			'tasks_assignees': '*',
			'tasks_labels': '*',
			'tasks_comments': '*',
			'tasks_relations': '*',
			'labels': ['read_one', 'read_all', 'create'],
			'projects': ['read_one', 'read_all', 'views_buckets_tasks_update'],
			'projects_views': ['read_one', 'read_all'],
			'projects_views_tasks': ['read_one', 'read_all'],
		},
	},
	{
		id: 'projects',
		groups: {
			'projects': '*',
			'projects_views': '*',
			'projects_teams': '*',
			'projects_users': '*',
			'projects_shares': '*',
			'projects_webhooks': '*',
			'projects_buckets': '*',
			'projects_views_tasks': '*',
			'tasks': ['read_one', 'read_all'],
			'teams': ['read_one', 'read_all'],
		},
	},
	{
		// Keep in sync with PermissionsForBot in veans/internal/client/routes.go.
		id: 'veans',
		groups: {
			tasks: ['read_one', 'read_all', 'create', 'update', 'position', 'read', 'update_bulk'],
			projects: [
				'read_one', 'read_all', 'tasks_by_index', 'tasks_by-index',
				'views_buckets', 'views_buckets_create', 'views_buckets_update', 'views_buckets_delete',
				'views_buckets_tasks', 'views_buckets_tasks_update',
				'views_buckets_put', 'views_buckets_post', 'views_buckets_tasks_put',
			],
			projects_views: ['read_one', 'read_all'],
			labels: ['read_one', 'read_all', 'create', 'update', 'delete'],
			tasks_comments: ['read_one', 'read_all', 'create', 'update', 'delete'],
			tasks_relations: ['create', 'delete'],
			tasks_assignees: ['read_all', 'create', 'delete', 'update_bulk'],
			tasks_labels: ['create', 'delete', 'read_all', 'update_bulk'],
			tasks_attachments: ['read_one', 'read_all', 'create'],
		},
	},
	{
		id: 'fullAccess',
		groups: {
			'*': '*',
		},
	},
]

const presets = computed(() => props.presets ?? defaultPresets)
// The preset last applied; any manual change to a single right clears it.
const chosenPreset = ref<string>()
const {groupLabel, rightLabel} = useApiTokenLabels()

let initialized = false
watch(availableRoutes, routes => {
	if (initialized || Object.keys(routes).length === 0) return
	initialized = true
	resetPermissions()

	// Apply initial values from props (e.g. from query parameters)
	if (props.initialTitle) {
		newToken.value.title = props.initialTitle
		newTokenTitleValid.value = true
	}

	if (props.initialScopes) {
		chosenPreset.value = props.initialPreset
		const requestedScopes = parseScopesFromQuery(props.initialScopes)
		for (const [group, permissions] of Object.entries(requestedScopes)) {
			if (newTokenPermissions.value[group]) {
				for (const permission of permissions) {
					if (newTokenPermissions.value[group][permission] !== undefined) {
						newTokenPermissions.value[group][permission] = true
					}
				}
				toggleGroupPermissionsFromChild(group, true)
			}
		}
	}
}, {immediate: true})

function resetPermissions() {
	newTokenPermissions.value = {}
	newTokenPermissionsGroup.value = {}
	newTokenPermissionValid.value = true
	Object.entries(availableRoutes.value).forEach(entry => {
		const [group, routes] = entry
		newTokenPermissions.value[group] = {}
		newTokenPermissionsGroup.value[group] = false
		Object.keys(routes).forEach(r => {
			newTokenPermissions.value[group][r] = isLocked(group, r)
		})
		toggleGroupPermissionsFromChild(group, true)
	})
}

function isLocked(group: string, permission: string) {
	return props.lockedScopes[group]?.includes(permission) ?? false
}

function isGroupLocked(group: string) {
	return Object.keys(availableRoutes.value[group]).every(permission => isLocked(group, permission))
}

function applyPreset(preset: ApiTokenPreset) {
	resetPermissions()
	chosenPreset.value = preset.id

	for (const [groupKey, permissions] of Object.entries(preset.groups)) {
		if (groupKey === '*') {
			for (const group of Object.keys(availableRoutes.value)) {
				applyPermissionsToGroup(group, permissions)
			}
		} else if (availableRoutes.value[groupKey]) {
			applyPermissionsToGroup(groupKey, permissions)
		}
	}
}

function applyPermissionsToGroup(group: string, permissions: string[] | '*') {
	if (permissions === '*') {
		selectPermissionGroup(group, true)
		newTokenPermissionsGroup.value[group] = true
	} else {
		for (const perm of permissions) {
			if (newTokenPermissions.value[group]?.[perm] !== undefined) {
				newTokenPermissions.value[group][perm] = true
			}
		}
		toggleGroupPermissionsFromChild(group, true)
	}
}

function selectPermissionGroup(group: string, checked: boolean) {
	Object.entries(availableRoutes.value[group]).forEach(entry => {
		const [key] = entry
		newTokenPermissions.value[group][key] = checked || isLocked(group, key)
	})
	if (checked) {
		newTokenPermissionValid.value = true
	}
}

function toggleGroupPermissionsFromChild(group: string, checked: boolean) {
	if (checked) {
		newTokenPermissionValid.value = true
		let allChecked = true
		Object.entries(availableRoutes.value[group]).forEach(entry => {
			const [key] = entry
			if (!newTokenPermissions.value[group][key]) {
				allChecked = false
			}
		})

		if (allChecked) {
			newTokenPermissionsGroup.value[group] = true
		}
	} else {
		newTokenPermissionsGroup.value[group] = false
	}
}

async function createToken() {
	newTokenTitleValid.value = newToken.value.title.trim() !== ''
	if (!newTokenTitleValid.value) {
		apiTokenTitle.value?.focus()
		return
	}

	let hasPermissions = false

	newToken.value.permissions = {}
	Object.entries(newTokenPermissions.value).forEach(([key, ps]) => {
		const all = Object.entries(ps)
			.filter(([permission, selected]) => selected || isLocked(key, permission))
			.map(p => p[0])
		if (all.length > 0) {
			newToken.value.permissions[key] = all
			hasPermissions = true
		}
	})

	if (!hasPermissions) {
		newTokenPermissionValid.value = false
		return
	}

	const expiry = Number(newTokenExpiry.value)
	if (!isNaN(expiry)) {
		newToken.value.expires_at = expiryDateIn(expiry).toISOString()
	} else {
		const customExpiry = newTokenExpiryCustom.value === null ? null : new Date(newTokenExpiryCustom.value)
		if (customExpiry === null || isNaN(customExpiry.getTime()) || customExpiry <= new Date()) {
			newTokenExpiryValid.value = false
			return
		}
		newTokenExpiryValid.value = true
		newToken.value.expires_at = customExpiry.toISOString()
	}

	if (props.ownerId !== undefined) {
		newToken.value.owner_id = props.ownerId
	}

	let token: IApiToken
	try {
		token = await createMutation.mutateAsync(newToken.value)
	} catch { return }

	// Reset before emitting: parents hide the form in their `created` handler, so
	// anything after the emit would write to a component that's already unmounting.
	newToken.value = emptyDraft()
	newTokenExpiry.value = DEFAULT_EXPIRY_DAYS
	newTokenExpiryCustom.value = expiryDateIn(DEFAULT_EXPIRY_DAYS)
	newTokenExpiryValid.value = true
	resetPermissions()
	chosenPreset.value = undefined

	emit('created', token)
}
</script>

<template>
	<form
		class="key-forge"
		@submit.prevent="createToken"
	>
		<FormField
			id="apiTokenTitle"
			ref="apiTokenTitle"
			v-model="newToken.title"
			v-focus
			:label="$t('user.settings.apiTokens.attributes.title')"
			type="text"
			:placeholder="$t('user.settings.apiTokens.attributes.titlePlaceholder')"
			:error="newTokenTitleValid ? null : $t('user.settings.apiTokens.titleRequired')"
			@keyup="() => newTokenTitleValid = newToken.title !== ''"
		/>

		<div class="field">
			<label
				class="label"
				for="apiTokenExpiry"
			>
				{{ $t('user.settings.apiTokens.attributes.expiresAt') }}
			</label>
			<div class="expiry-row">
				<div class="control select">
					<select
						id="apiTokenExpiry"
						v-model="newTokenExpiry"
					>
						<option value="30">
							{{ $t('user.settings.apiTokens.30d') }}
						</option>
						<option value="60">
							{{ $t('user.settings.apiTokens.60d') }}
						</option>
						<option value="90">
							{{ $t('user.settings.apiTokens.90d') }}
						</option>
						<option value="custom">
							{{ $t('misc.custom') }}
						</option>
					</select>
				</div>
				<div
					v-if="newTokenExpiry === 'custom'"
					class="control"
				>
					<Datepicker
						v-model="newTokenExpiryCustom"
						:choose-date-label="$t('user.settings.apiTokens.attributes.expiresAt')"
						:show-shortcuts="false"
						:min-date="now"
						@update:modelValue="newTokenExpiryValid = true"
					/>
				</div>
			</div>
			<p
				v-if="!newTokenExpiryValid"
				class="help is-danger"
			>
				{{ $t('user.settings.apiTokens.expiryInvalid') }}
			</p>
		</div>

		<!-- What the key opens: one choice per preset, like the radio rows of the interface options. -->
		<div
			class="field preset-buttons"
			role="radiogroup"
			aria-labelledby="apiTokenPresets"
		>
			<span
				id="apiTokenPresets"
				class="label"
			>{{ $t('user.settings.apiTokens.presets.title') }}</span>
			<p class="preset-explanation">
				{{ $t('user.settings.apiTokens.permissionExplanation') }}
			</p>
			<button
				v-for="preset in presets"
				:key="preset.id"
				type="button"
				role="radio"
				class="preset"
				:aria-checked="chosenPreset === preset.id"
				data-sound="click"
				@click="applyPreset(preset)"
			>
				<span
					class="preset-radio"
					aria-hidden="true"
				/>
				<span class="preset-name">{{ preset.label ?? $t(`user.settings.apiTokens.presets.${preset.id}`) }}</span>
				<span
					v-if="$te(`user.settings.apiTokens.presetHints.${preset.id}`)"
					class="preset-hint"
				>{{ $t(`user.settings.apiTokens.presetHints.${preset.id}`) }}</span>
			</button>
		</div>

		<!-- Every right on its own, folded away like a collapsed quest log header. -->
		<details class="doors">
			<summary
				class="doors-toggle"
				data-sound="click"
			>
				{{ $t('user.settings.apiTokens.fineTune') }}
			</summary>
			<div class="doors-list">
				<fieldset
					v-for="(groupRoutes, group) in availableRoutes"
					:key="group"
					class="door-group"
				>
					<legend v-if="Object.keys(groupRoutes).length >= 1">
						<FancyCheckbox
							v-model="newTokenPermissionsGroup[group]"
							:disabled="isGroupLocked(group)"
							class="door-group-name"
							@update:modelValue="checked => {chosenPreset = undefined; selectPermissionGroup(group, checked)}"
						>
							{{ groupLabel(group) }}
						</FancyCheckbox>
					</legend>
					<div class="door-rights">
						<FancyCheckbox
							v-for="(paths, permission) in groupRoutes"
							:key="group+'-'+permission"
							v-model="newTokenPermissions[group][permission]"
							:disabled="isLocked(group, permission)"
							class="door-right"
							@update:modelValue="checked => {chosenPreset = undefined; toggleGroupPermissionsFromChild(group, checked)}"
						>
							{{ rightLabel(permission) }}
						</FancyCheckbox>
					</div>
				</fieldset>
			</div>
		</details>

		<p
			v-if="!newTokenPermissionValid"
			class="help is-danger"
		>
			{{ $t('user.settings.apiTokens.permissionRequired') }}
		</p>
		<div class="forge-buttons">
			<XButton
				variant="secondary"
				type="button"
				@click="emit('cancel')"
			>
				{{ $t('misc.cancel') }}
			</XButton>
			<XButton
				:loading="createMutation.isPending.value"
				type="submit"
			>
				{{ $t('user.settings.apiTokens.createToken') }}
			</XButton>
		</div>
	</form>
</template>

<style lang="scss" scoped>
.expiry-row {
	display: flex;
	flex-wrap: wrap;
	gap: wow-px(6);
}

.preset-explanation {
	margin-block: wow-px(2) wow-px(6);
}

// A radio row: the Classic radio button, the preset's name in gold and what it grants in white.
.preset {
	display: grid;
	grid-template-columns: auto auto 1fr;
	align-items: baseline;
	column-gap: wow-px(8);
	inline-size: 100%;
	padding: wow-px(3) wow-px(4);
	border: 0;
	background: transparent;
	text-align: start;
	font: inherit;
	cursor: pointer;
	position: relative;

	// The list highlight bar, faint as in the options lists.
	&:hover::before {
		content: '';
		position: absolute;
		inset: 0;
		background: url('#{$wow-textures}/buttons/ui-listbox-highlight2.png') center / 100% 100% no-repeat;
		opacity: .3;
		pointer-events: none;
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
	}

	@media screen and (max-width: $tablet) {
		grid-template-columns: auto 1fr;

		.preset-hint {
			grid-column: 2;
		}
	}
}

.preset-radio {
	align-self: center;
	inline-size: 16px;
	block-size: 16px;
	background: url('#{$wow-textures}/buttons/ui-radiobutton.png') 0 0 / 400% 100% no-repeat;

	[aria-checked='true'] > & {
		background-position: 33.333% 0;
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-gold);
		border-radius: 50%;
	}
}

.preset-name {
	@include wow-text-gold;
	white-space: nowrap;
}

.preset-hint {
	color: var(--wow-white);
	font-size: .85rem;
}

// The fold: a plus/minus button and a gold title, like a quest log zone header.
.doors {
	margin-block: wow-px(8);
}

.doors-toggle {
	display: flex;
	align-items: center;
	gap: wow-px(6);
	list-style: none;
	cursor: pointer;
	color: var(--wow-gold);

	&::-webkit-details-marker {
		display: none;
	}

	&::before {
		content: '';
		inline-size: wow-px(16);
		block-size: wow-px(16);
		background: url('#{$wow-textures}/buttons/ui-plusbutton-up.png') center / 100% 100% no-repeat;
	}

	[open] > &::before {
		background-image: url('#{$wow-textures}/buttons/ui-minusbutton-up.png');
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
	}
}

.doors-list {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(wow-px(190), 1fr));
	gap: wow-px(8) wow-px(14);
	margin-block-start: wow-px(8);
	padding: wow-px(8);
	background: rgba(0, 0, 0, .5);
	border: 1px solid rgba(107, 100, 87, .5);
}

.door-group {
	min-inline-size: 0;
	margin: 0;
	padding: 0;
	border: 0;

	legend {
		padding: 0;
	}
}

.door-rights {
	display: flex;
	flex-direction: column;
	gap: wow-px(2);
	padding-inline-start: wow-px(14);
}

.door-right :deep(.fancy-checkbox__content) {
	color: var(--wow-white);
}

.forge-buttons {
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-end;
	gap: wow-px(6);
	margin-block-start: wow-px(10);
}
</style>
