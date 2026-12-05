<template>
	<aside
		:class="{'is-active': baseStore.menuActive, 'is-resizing': isResizing}"
		class="menu-container"
		:style="{'--sidebar-width': sidebarWidthStyle}"
	>
		<div class="menu-scroll">
			<nav
				class="menu top-menu"
				:aria-label="$t('navigation.main')"
			>
				<RouterLink
					:to="{name: 'home'}"
					:data-sound="linkSound('tab')"
					class="logo"
					:aria-label="$t('navigation.home')"
				>
					<Logo
						width="164"
						height="48"
					/>
				</RouterLink>
				<menu class="menu-list other-menu-items">
					<li>
						<RouterLink
							v-shortcut="SHORTCUTS.navigation.overview"
							:to="{ name: 'home'}"
							:data-sound="linkSound('tab')"
						>
							<span
								class="menu-item-icon icon has-art"
								style="

--menu-art: url('/wow/textures/icons/inv_misc_book_09.png')"
							>
								<Icon icon="calendar" />
							</span>
							{{ $t('navigation.overview') }}
						</RouterLink>
					</li>
					<li>
						<RouterLink
							v-shortcut="SHORTCUTS.navigation.upcoming"
							:to="{ name: 'tasks.range'}"
							:data-sound="linkSound('tab')"
						>
							<span
								class="menu-item-icon icon has-art"
								style="

--menu-art: url('/wow/textures/icons/inv_misc_pocketwatch_01.png')"
							>
								<Icon :icon="['far', 'calendar-alt']" />
							</span>
							{{ $t('navigation.upcoming') }}
						</RouterLink>
					</li>
					<li>
						<RouterLink
							v-shortcut="SHORTCUTS.navigation.projects"
							:to="{ name: 'projects.index'}"
							:data-sound="linkSound('tab')"
						>
							<span
								class="menu-item-icon icon has-art"
								style="

--menu-art: url('/wow/textures/icons/inv_misc_map_01.png')"
							>
								<Icon icon="layer-group" />
							</span>
							{{ $t('project.projects') }}
						</RouterLink>
					</li>
					<li>
						<RouterLink
							v-shortcut="SHORTCUTS.navigation.labels"
							:to="{ name: 'labels.index'}"
							:data-sound="linkSound('tab')"
						>
							<span
								class="menu-item-icon icon has-art"
								style="

--menu-art: url('/wow/textures/icons/inv_misc_note_01.png')"
							>
								<Icon icon="tags" />
							</span>
							{{ $t('label.title') }}
						</RouterLink>
					</li>
					<li>
						<RouterLink
							v-shortcut="SHORTCUTS.navigation.teams"
							:to="{ name: 'teams.index'}"
							:data-sound="linkSound('tab')"
						>
							<span
								class="menu-item-icon icon has-art"
								style="

--menu-art: url('/wow/textures/icons/inv_misc_tabardpvp_01.png')"
							>
								<Icon icon="users" />
							</span>
							{{ $t('team.title') }}
						</RouterLink>
					</li>
					<li v-if="timeTrackingEnabled">
						<RouterLink
							:to="{ name: 'time-tracking'}"
							:data-sound="linkSound('tab')"
						>
							<span
								class="menu-item-icon icon has-art"
								style="

--menu-art: url('/wow/textures/icons/inv_misc_pocketwatch_02.png')"
							>
								<Icon :icon="['far', 'clock']" />
							</span>
							{{ $t('timeTracking.title') }}
						</RouterLink>
					</li>
					<li>
						<RouterLink
							:to="{ name: 'trash'}"
							:data-sound="linkSound('tab')"
							:class="{'router-link-exact-active': $route.name === 'trash.tasks' || $route.name === 'trash.projects'}"
						>
							<span
								class="menu-item-icon icon has-art"
								style="

--menu-art: url('/wow/textures/icons/inv_crate_01.png')"
							>
								<Icon icon="trash-alt" />
							</span>
							{{ $t('trash.title') }}
						</RouterLink>
					</li>
				</menu>
			</nav>

			<Loading
				v-if="projectList.isLoading"
				variant="small"
			/>
			<template v-else>
				<nav
					v-if="favoriteProjects.length"
					class="menu"
					:aria-label="$t('project.pseudo.favorites.title')"
				>
					<ProjectsNavigation
						:model-value="favoriteProjects"
						:can-edit-order="false"
						:can-collapse="false"
					/>
				</nav>
			
				<nav
					v-if="savedFilterProjects.length"
					class="menu"
					:aria-label="$t('navigation.savedFilters')"
				>
					<ProjectsNavigation
						:model-value="savedFilterProjects"
						:can-edit-order="false"
						:can-collapse="false"
					/>
				</nav>

				<nav
					class="menu"
					:aria-label="$t('project.projects')"
				>
					<ProjectsNavigation
						:model-value="projects"
						:can-edit-order="true"
						:can-collapse="true"
					/>
				</nav>
			</template>

			<PoweredByLink
				class="mbs-auto"
				utm-medium="navigation"
			/>
		</div>

		<div
			v-if="!isMobile"
			class="resize-handle"
			@mousedown="startResize"
			@touchstart="startResize"
		/>
	</aside>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import {SHORTCUTS} from '@/constants/shortcuts'
import PoweredByLink from '@/components/home/PoweredByLink.vue'
import Logo from '@/components/home/Logo.vue'
import Loading from '@/components/misc/Loading.vue'

import {useBaseStore} from '@/stores/base'
import {useProjects} from '@/composables/useProjects'
import {useConfigStore} from '@/stores/config'
import {PRO_FEATURE} from '@/constants/proFeatures'
import ProjectsNavigation from '@/components/home/ProjectsNavigation.vue'
import {useSidebarResize} from '@/composables/useSidebarResize'
import type {WowSound} from '@/helpers/wowSound'

const baseStore = useBaseStore()
const projectList = useProjects()
const configStore = useConfigStore()

const timeTrackingEnabled = computed(() => configStore.isProFeatureEnabled(PRO_FEATURE.TIME_TRACKING))

const {sidebarWidthStyle, isResizing, startResize, isMobile} = useSidebarResize()

// On a phone the menu is a drawer that a pick closes, so the pick sounds like the log closing.
function linkSound(name: WowSound): WowSound {
	return isMobile.value ? 'quest-log-close' : name
}

const projects = computed(() => projectList.notArchivedRootProjects)
const favoriteProjects = computed(() => projectList.favoriteProjects)
const savedFilterProjects = computed(() => projectList.savedFilterProjects)
</script>

<style lang="scss" scoped>
.logo {
	display: block;
	padding-inline: 1rem;
	margin-block-end: .5rem;
	text-align: center;

	@media screen and (min-width: $tablet) {
		display: none;
	}
}

// The sidebar is one tall dialog box holding the zone list, like the left
// column of the options and auction frames.
.menu-container {
	--sidebar-width: #{$navbar-width};

	@include wow-dialog;
	display: flex;
	flex-direction: column;
	color: var(--wow-gold);
	transition: transform $transition-duration ease-in;
	position: fixed;
	inset-block-start: $navbar-height;
	inset-block-end: .5rem;
	inset-inline-start: .5rem;
	transform: translateX(calc(-100% - .5rem));
	inline-size: calc(var(--sidebar-width) - .5rem);

	[dir="rtl"] & {
		transform: translateX(calc(100% + .5rem));
	}

	@media screen and (max-width: $tablet) {
		inset-block: .5rem;
		inline-size: min(80vw, 20rem);
		z-index: 20;
	}

	&.is-active {
		transform: translateX(0);
		transition: transform $transition-duration ease-out;
	}

	&.is-resizing {
		transition: none;
	}
}

.menu-scroll {
	display: flex;
	flex-direction: column;
	flex: 1 1 auto;
	min-block-size: 0;
	overflow-y: auto;
	padding-block: .5rem;
}

.resize-handle {
	position: absolute;
	inset-block-start: 0;
	inset-block-end: 0;
	inset-inline-end: wow-px(-11);
	inline-size: 6px;
	cursor: ew-resize;
	background: transparent;
	transition: background-color $transition-duration ease;
	touch-action: none;

	&:hover,
	&:active {
		background-color: hsla(var(--primary-hsl), .5);
	}
}

.top-menu .menu-list {
	.list-menu-link,
	li > a {
		padding-inline-start: 1rem;
	}
}

// A carved divider between the menu groups.
.menu + .menu {
	margin-block-start: .35rem;
	padding-block-start: .5rem;
	background: url('#{$wow-textures}/dialogframe/ui-dialogbox-divider.png') 0 0 / 133% wow-px(32) no-repeat;
}
</style>
