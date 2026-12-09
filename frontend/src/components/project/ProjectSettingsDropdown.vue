<template>
	<Dropdown
		ref="menu"
		:title="getProjectTitle({id: project.id, title: project.title ?? ''})"
	>
		<template #trigger="triggerProps">
			<slot
				name="trigger"
				v-bind="triggerProps"
			>
				<BaseButton
					class="dropdown-trigger wow-menu-button"
					:aria-expanded="triggerProps.open"
					@click="triggerProps.toggleOpen"
				>
					<span class="is-sr-only">{{ $t('project.openSettingsMenu') }}</span>
				</BaseButton>
			</slot>
		</template>
		<!-- Entries that open a window (Edit, Views, Share…) play the window sounds, and the confirm popups
		(New Zone, Archive, Delete) the popup sounds, each paired with its own close. Track clicks like a
		UIDropDownMenu button. -->
		<template #default="{close}">
			<DropdownItem
				v-if="canToggleFavorite"
				data-sound="click"
				class="favorite-item"
				@click="toggleFavorite"
			>
				{{ project.is_favorite ? $t('project.unfavorite') : $t('project.favorite') }}
			</DropdownItem>
			<template v-if="isSavedFilterProject(project)">
				<DropdownItem
					data-sound="window-open"
					:to="dialogLink('filter.settings.edit')"
					icon="pen"
				>
					{{ $t('menu.edit') }}
				</DropdownItem>
				<DropdownItem
					data-sound="window-open"
					:to="dialogLink('project.settings.views')"
					icon="eye"
				>
					{{ $t('menu.views') }}
				</DropdownItem>
				<slot name="before-delete" />
				<DropdownItem
					data-sound="menu-open"
					:to="dialogLink('filter.settings.delete')"
					icon="trash-alt"
					class="has-text-danger"
				>
					{{ $t('misc.delete') }}
				</DropdownItem>
			</template>

			<template v-else-if="project.is_archived">
				<DropdownItem
					data-sound="menu-open"
					:to="dialogLink('project.settings.archive')"
					icon="archive"
				>
					{{ $t('menu.unarchive') }}
				</DropdownItem>
			</template>
			<template v-else>
				<DropdownItem
					data-sound="window-open"
					:to="dialogLink('project.settings.edit')"
					icon="pen"
				>
					{{ $t('menu.edit') }}
				</DropdownItem>
				<DropdownItem
					data-sound="window-open"
					:to="dialogLink('project.settings.views')"
					icon="eye"
				>
					{{ $t('menu.views') }}
				</DropdownItem>
				<DropdownItem
					v-if="backgroundsEnabled"
					data-sound="window-open"
					:to="dialogLink('project.settings.background')"
					icon="image"
				>
					{{ $t('menu.setBackground') }}
				</DropdownItem>
				<DropdownItem
					data-sound="window-open"
					:to="dialogLink('project.settings.share')"
					icon="share-alt"
				>
					{{ $t('menu.share') }}
				</DropdownItem>
				<DropdownItem
					data-sound="window-open"
					:to="dialogLink('project.settings.duplicate')"
					icon="paste"
				>
					{{ $t('menu.duplicate') }}
				</DropdownItem>
				<DropdownItem
					v-tooltip="isDefaultProject ? $t('menu.cantArchiveIsDefault') : ''"
					data-sound="menu-open"
					:to="dialogLink('project.settings.archive')"
					icon="archive"
					:disabled="isDefaultProject"
				>
					{{ $t('menu.archive') }}
				</DropdownItem>
				<Subscription
					class="has-no-shadow"
					entity="project"
					:entity-id="project.id"
					:model-value="project.subscription ?? null"
					type="dropdown"
					@toggle="subscribed => { close(); subscriptionMutation.mutateAsync({projectId: project.id, subscribed}) }"
				/>
				<DropdownItem
					data-sound="window-open"
					:to="dialogLink('project.settings.webhooks')"
					icon="bolt"
				>
					{{ $t('project.webhooks.title') }}
				</DropdownItem>
				<DropdownItem
					data-sound="menu-open"
					:to="{ name: 'project.createFromParent', params: { parentProjectId: project.id }, state: { backdropView: route.fullPath } }"
					icon="layer-group"
				>
					{{ $t('menu.createProject') }}
				</DropdownItem>
				<slot name="before-delete" />
				<DropdownItem
					v-if="forceAllActions || project.max_permission === PERMISSIONS.ADMIN"
					v-tooltip="isDefaultProject ? $t('menu.cantDeleteIsDefault') : ''"
					data-sound="menu-open"
					:to="dialogLink('project.settings.delete')"
					icon="trash-alt"
					class="has-text-danger"
					:disabled="isDefaultProject"
				>
					{{ $t('menu.delete') }}
				</DropdownItem>
			</template>
		</template>
	</Dropdown>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import type {RouteLocationRaw} from 'vue-router'
import {useRoute} from 'vue-router'

import BaseButton from '@/components/base/BaseButton.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import Subscription from '@/components/misc/Subscription.vue'
import type {Project} from '@/client/generated'

import {
	getSavedFilterIdFromProjectId,
	isFavoritesPseudoProject,
	isSavedFilterProject,
	usePatchProjectFavoriteMutation,
	useSetProjectSubscriptionMutation,
} from '@/client/queries/projects'
import {usePatchSavedFilterFavoriteMutation} from '@/client/queries/savedFilters'
import {getProjectTitle} from '@/helpers/getProjectTitle'
import {useConfigStore} from '@/stores/config'
import {useAuthStore} from '@/stores/auth'
import {PERMISSIONS} from '@/constants/permissions'
import type {MenuPoint} from '@/helpers/contextMenu'

const props = withDefaults(defineProps<{
	project: Project & Required<Pick<Project, 'id'>>
	forceAllActions?: boolean
}>(), {
	forceAllActions: false,
})

const menu = ref<InstanceType<typeof Dropdown> | null>(null)
// Lets the zone's tile or sidebar entry open this menu at the pointer on a right click.
defineExpose({openAt: (point: MenuPoint) => menu.value?.openAt(point)})

const route = useRoute()

// A dialog opens over the page the menu was used on, as a quest window opens over its log.
function dialogLink(name: string): RouteLocationRaw {
	return {name, params: {projectId: props.project.id}, state: {backdropView: route.fullPath}}
}

const subscriptionMutation = useSetProjectSubscriptionMutation()

const configStore = useConfigStore()
const backgroundsEnabled = computed(() => configStore.enabled_background_providers?.length > 0)

const authStore = useAuthStore()
const isDefaultProject = computed(() => props.project?.id === authStore.settings.default_project_id)

const projectFavoriteMutation = usePatchProjectFavoriteMutation()
const savedFilterFavoriteMutation = usePatchSavedFilterFavoriteMutation()

// Zones the user may write to and their own saved filters can be tracked.
const canToggleFavorite = computed(() => {
	const project = props.project
	if (isFavoritesPseudoProject(project) || project.is_archived) {
		return false
	}
	if (project.id > 0) {
		return typeof project.max_permission === 'number' && project.max_permission > PERMISSIONS.READ
	}
	return isSavedFilterProject(project)
})

async function toggleFavorite() {
	const project = props.project
	const isFavorite = !project.is_favorite
	if (isSavedFilterProject(project)) {
		await savedFilterFavoriteMutation.mutateAsync({
			id: getSavedFilterIdFromProjectId(project.id),
			isFavorite,
		})
		return
	}
	await projectFavoriteMutation.mutateAsync({id: project.id, isFavorite})
}
</script>
