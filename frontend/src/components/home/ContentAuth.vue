<template>
	<div class="content-auth">
		<BaseButton
			v-show="menuActive"
			:aria-label="$t('navigation.closeSidebar')"
			class="menu-hide-button d-print-none"
			data-sound="quest-log-close"
			@click="baseStore.setMenuActive(false)"
		>
			<Icon icon="times" />
		</BaseButton>
		<div
			class="app-container"
			:class="{'has-background': background || blurHash}"
			:style="{'background-image': blurHash && `url(${blurHash})`}"
		>
			<div
				:class="{'is-visible': background}"
				class="app-container-background background-fade-in d-print-none"
				:style="{
					'background-image': background && `url(${background})`,
					'filter': backgroundBrightness ? `brightness(${backgroundBrightness}%)` : undefined
				}"
			/>
			<Navigation class="d-print-none" />
			<main
				id="main-content"
				tabindex="-1"
				class="app-content"
				:class="[
					{ 'is-menu-enabled': menuActive },
					$route.name,
				]"
				:style="{'--sidebar-width': sidebarWidthStyle}"
			>
				<BaseButton
					v-show="menuActive"
					:aria-label="$t('navigation.closeSidebar')"
					class="mobile-overlay d-print-none"
					data-sound="quest-log-close"
					@click="baseStore.setMenuActive(false)"
				/>

				<QuickActions />

				<RouterView
					v-slot="{ Component }"
					:route="routeWithModal"
				>
					<keep-alive :include="['project.view']">
						<component :is="Component" />
					</keep-alive>
				</RouterView>

				<RouterView
					v-if="dialogOverBackdrop"
					:route="route"
				/>

				<Modal
					:enabled="typeof currentModal !== 'undefined'"
					variant="scrolling"
					class="task-detail-view-modal"
					:aria-label="$t('task.detail.title')"
					@close="closeQuestModal()"
				>
					<component
						:is="currentModal"
						@close="closeModal()"
					/>
				</Modal>

				<BaseButton
					v-shortcut="SHORTCUTS.showKeyboardShortcuts"
					class="keyboard-shortcuts-button d-print-none"
					data-sound="menu-open"
					@click="showKeyboardShortcuts()"
				>
					<span class="is-sr-only">{{ $t('keyboardShortcuts.title') }}</span>
					<Icon icon="keyboard" />
				</BaseButton>
			</main>
		</div>
		<QuestContextMenu />
		<!-- On the body, so it also covers the header above this layout. -->
		<Teleport to="body">
			<CustomTransition name="fade">
				<LoadingScreen v-if="!worldLoaded" />
			</CustomTransition>
		</Teleport>
	</div>
</template>

<script lang="ts" setup>
import {ref, watch, computed, onBeforeUnmount} from 'vue'
import {useRoute, useRouter} from 'vue-router'

import {SHORTCUTS} from '@/constants/shortcuts'
import Navigation from '@/components/home/Navigation.vue'
import QuickActions from '@/components/quick-actions/QuickActions.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'
import LoadingScreen from '@/components/home/LoadingScreen.vue'
import QuestContextMenu from '@/components/quest-menu/QuestContextMenu.vue'

import {useBaseStore} from '@/stores/base'

import {useRouteWithModal} from '@/composables/useRouteWithModal'
import {playSound} from '@/helpers/wowSound'
import {useRenewTokenOnFocus} from '@/composables/useRenewTokenOnFocus'
import {useSidebarResize} from '@/composables/useSidebarResize'
import {useWebSocket} from '@/composables/useWebSocket'
import {useServerCacheEvents} from '@/composables/useServerCacheEvents'
import {useGameEscape} from '@/composables/useGameEscape'
import {useAuthStore} from '@/stores/auth'
import {useProjects} from '@/composables/useProjects'

const authStore = useAuthStore()

// As after Enter World, the loading screen stays up until the zones have loaded, so the
// Overview never shows half built. It shows once per sign-in, not on later refetches.
const projects = useProjects()
const worldLoaded = ref(false)
watch(() => projects.isLoading, isLoading => {
	if (!isLoading) {
		worldLoaded.value = true
	}
}, {immediate: true})
const backgroundBrightness = computed(() =>
	authStore.settings?.frontend_settings?.background_brightness,
)

const {sidebarWidthStyle} = useSidebarResize()

const {routeWithModal, currentModal, dialogOverBackdrop, closeModal} = useRouteWithModal()

// Escape and a click beside the quest window close it with the quest log's close sound,
// as its close box does.
function closeQuestModal() {
	playSound('quest-log-close')
	closeModal()
}

const baseStore = useBaseStore()
const background = computed(() => baseStore.background)
const blurHash = computed(() => baseStore.blurHash)
const menuActive = computed(() => baseStore.menuActive)

function showKeyboardShortcuts() {
	baseStore.setKeyboardShortcutsActive(true)
}

const route = useRoute()
const router = useRouter()

// FIXME: this is really error prone
// Reset the current project highlight in menu if the current route is not project related.
watch(() => route.name as string, (routeName) => {
	if (
		routeName &&
		(
			[
				'home',
				'teams.index',
				'teams.edit',
				'tasks.range',
				'labels.index',
				'migrate.start',
				'projects.index',
			].includes(routeName) ||
			routeName.startsWith('user.settings')
		)
	) {
		baseStore.setCurrentProject(null)
	}
})

// TODO: Reset the title if the page component does not set one itself

useRenewTokenOnFocus()
useGameEscape()

useServerCacheEvents()
const {connect} = useWebSocket()
connect()

// Listen for task creation from the quick-entry window
const taskUpdateChannel = new BroadcastChannel('vikunja-task-updates')
taskUpdateChannel.onmessage = (event) => {
	if (event.data?.type === 'task-created-open' && event.data?.taskId) {
		router.push({name: 'task.detail', params: {id: event.data.taskId}})
	}
}

onBeforeUnmount(() => {
	taskUpdateChannel.close()
})
</script>

<style lang="scss" scoped>
// The red close box of a Classic frame, at the corner of the open zone list.
.menu-hide-button {
	position: fixed;
	inset-block-start: 0.75rem;
	inset-inline-end: 0.75rem;
	z-index: 31;
	inline-size: wow-px(30);
	block-size: wow-px(28);
	background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/ui/close-down.png');
	}

	:deep(svg) {
		display: none;
	}

	@at-root .no-wow-assets & :deep(svg) {
		display: block;
		color: var(--wow-gold);
	}

	@media screen and (min-width: $tablet) {
		display: none;
	}
}

.app-container {
	min-block-size: calc(100vh - 65px);
}

.app-content {
	--sidebar-width: #{$navbar-width};

	display: flow-root;
	z-index: 10;
	position: relative;
	padding: 1.5rem 0.5rem 0;
	// TODO refactor: DRY `transition-timing-function` with `./Navigation.vue`.
	transition: margin-inline-start $transition-duration;

	@media screen and (max-width: $tablet) {
		margin-inline-start: 0;
		margin-inline-end: 0;
		min-block-size: calc(100vh - 4rem);
		// The header's system message line (AppHeader) takes the place of the top padding.
		padding-block-start: 0;
	}

	@media screen and (min-width: $tablet) {
		padding: $navbar-height + 1.5rem 1.5rem 0 1.5rem;
	}

	&.is-menu-enabled {
		@media screen and (min-width: $tablet) {
			margin-inline-start: var(--sidebar-width);
		}
	}

	// Used to make sure the spinner is always in the middle while loading
	> .loader-container {
		min-block-size: calc(100vh - #{$navbar-height + 1.5rem + 1rem});
	}
}

.mobile-overlay {
	display: none;
	position: fixed;
	inset-block-start: 0;
	inset-block-end: 0;
	inset-inline-start: 0;
	inset-inline-end: 0;
	block-size: 100vh;
	inline-size: 100vw;
	background: rgba(0, 0, 0, .7);
	z-index: 5;
	opacity: 0;
	transition: all $transition;

	@media screen and (max-width: $tablet) {
		display: block;
		opacity: 1;
	}
}

.keyboard-shortcuts-button {
	position: fixed;
	inset-block-end: calc(var(--bottom-banners-end-height, 0px) + 1rem - 4px);
	inset-inline-end: 1rem;
	z-index: 4500; // The modal has a z-index of 4000
	color: var(--wow-gold);

	@media screen and (max-width: $tablet) {
		display: none;
	}
}

.content-auth {
	position: relative;
	z-index: 1;
}
</style>
