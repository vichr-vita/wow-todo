<template>
	<header
		:class="{ 'has-background': background, 'menu-active': menuActive }"
		aria-label="main navigation"
		class="navbar d-print-none"
	>
		<Dropdown
			ref="gameMenu"
			class="game-menu"
			:toggle-sound="null"
		>
			<template #trigger="{ toggleOpen, open }">
				<BaseButton
					class="player-frame"
					:aria-expanded="open"
					:aria-label="$t('navigation.mainMenu')"
					:data-sound="open ? 'menu-close' : 'menu-open'"
					@click="toggleOpen"
				>
					<span class="player-portrait">
						<UserAvatar
							:user="authStore.info"
							:size="120"
						/>
					</span>
					<span
						class="player-name"
						:style="{'--name-length': playerName.length}"
						:title="authStore.userDisplayName"
					>{{ playerName }}</span>
					<span class="player-bar player-health" />
					<span class="player-bar player-mana" />
				</BaseButton>
			</template>

			<template #default="{ close }">
				<div class="game-menu-header">
					{{ $t('navigation.mainMenu') }}
				</div>
				<DropdownItem :to="{ name: 'user.settings' }">
					{{ $t('user.settings.title') }}
				</DropdownItem>
				<DropdownItem
					v-if="adminPanelEnabled && authStore.info?.is_admin"
					:to="{ name: 'admin.overview' }"
				>
					{{ $t('admin.title') }}
				</DropdownItem>
				<DropdownItem
					v-for="(link, index) in legalLinks"
					:key="index"
					:href="link.url"
				>
					{{ link.text }}
				</DropdownItem>
				<DropdownItem
					data-sound="menu-open"
					@click="baseStore.setKeyboardShortcutsActive(true)"
				>
					{{ $t('keyboardShortcuts.title') }}
				</DropdownItem>
				<DropdownItem :to="{ name: 'about' }">
					{{ $t('about.title') }}
				</DropdownItem>
				<DropdownItem
					class="game-menu-logout"
					data-sound="menu-close"
					@click="authStore.logout()"
				>
					{{ $t('user.auth.logout') }}
				</DropdownItem>
				<DropdownItem
					class="game-menu-return"
					data-sound="menu-close"
					@click="close()"
				>
					{{ $t('navigation.returnToGame') }}
				</DropdownItem>
			</template>
		</Dropdown>

		<MenuButton class="menu-button" />

		<div
			v-if="currentProject?.id"
			class="project-title-wrapper"
		>
			<!-- A zone with a description links its name to that description. -->
			<component
				:is="hasDescription ? BaseButton : 'span'"
				v-tooltip="hasDescription ? $t('project.description') : undefined"
				class="project-title"
				:to="hasDescription ? { name: 'project.info', params: { projectId: currentProject.id } } : undefined"
			>
				{{ currentProject.title === '' ? $t('misc.loading') : getProjectTitle(currentProject) }}
			</component>

			<ProjectSettingsDropdown
				v-if="canWriteCurrentProject && currentProject.id !== -1"
				class="project-title-dropdown"
				:project="currentProject"
			/>
		</div>

		<div
			v-else-if="pageTitle"
			class="project-title-wrapper"
		>
			<span class="project-title">{{ pageTitle }}</span>
		</div>

		<div class="navbar-end">
			<TimerBadge />
			<OpenQuickActions />
			<Notifications />
			<BaseButton
				v-tooltip="soundMuted ? $t('navigation.unmuteSound') : $t('navigation.muteSound')"
				class="trigger-button sound-button"
				:class="{'is-muted': soundMuted}"
				:aria-label="soundMuted ? $t('navigation.unmuteSound') : $t('navigation.muteSound')"
				:aria-pressed="soundMuted"
				@click="toggleMute"
			/>
		</div>

		<!-- Phones: the header's bottom line, where Notification.vue prints system messages. -->
		<div
			class="system-text-line"
			aria-hidden="true"
		/>
	</header>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { PERMISSIONS as Permissions } from '@/constants/permissions'
import { PRO_FEATURE } from '@/constants/proFeatures'

import ProjectSettingsDropdown from '@/components/project/ProjectSettingsDropdown.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import Notifications from '@/components/notifications/Notifications.vue'
import TimerBadge from '@/components/time-tracking/TimerBadge.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import MenuButton from '@/components/home/MenuButton.vue'
import OpenQuickActions from '@/components/misc/OpenQuickActions.vue'
import UserAvatar from '@/components/misc/UserAvatar.vue'

import { getProjectTitle } from '@/helpers/getProjectTitle'
import { isEditorContentEmpty } from '@/helpers/editorContentEmpty'

import { useBaseStore } from '@/stores/base'
import { useConfigStore } from '@/stores/config'
import { useAuthStore } from '@/stores/auth'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {useLegalLinks} from '@/composables/useLegalLinks'
import {playSound, soundMuted} from '@/helpers/wowSound'

const baseStore = useBaseStore()
const {currentProject} = useCurrentProject()
const background = computed(() => baseStore.background)
const canWriteCurrentProject = computed(() =>
	currentProject.value?.max_permission !== null &&
	currentProject.value?.max_permission !== undefined &&
	currentProject.value.max_permission > Permissions.READ,
)
const menuActive = computed(() => baseStore.menuActive)
const hasDescription = computed(() => !isEditorContentEmpty(currentProject.value?.description ?? ''))

// Standalone pages (no project) surface their route's title in the header.
const route = useRoute()
const { t } = useI18n()
const pageTitle = computed(() => {
	const title = route.meta.title as string | undefined
	return title ? t(title) : ''
})

// Browser Back or Forward changes the page under an open Main Menu; the menu closes with it, silently.
const gameMenu = ref<InstanceType<typeof Dropdown> | null>(null)
watch(() => route.fullPath, () => gameMenu.value?.close())

const authStore = useAuthStore()
// A Classic character name is one word, so the name plate shows the first word of the
// display name whole; the full name is in the plate's title.
const playerName = computed(() => authStore.userDisplayName?.trim().split(/\s+/)[0] ?? '')

const configStore = useConfigStore()
const legalLinks = useLegalLinks()
const adminPanelEnabled = computed(() => configStore.isProFeatureEnabled(PRO_FEATURE.ADMIN_PANEL))

// Unmuting answers with a click, so the button confirms that sound is back.
function toggleMute() {
	soundMuted.value = !soundMuted.value
	if (!soundMuted.value) {
		playSound('click')
	}
}
</script>

<style lang="scss" scoped>
// The header is the top edge of the game screen: the player's unit frame on the left
// (it opens the Main Menu), the zone name in the middle, a few small buttons on the right.
.navbar {
	--navbar-button-min-width: 40px;
	--navbar-gap-width: .5rem;
	--navbar-icon-size: 1.1rem;
	// The unit frame art is 195x76; this scales it to the header height.
	--player-frame-scale: .78;

	position: fixed;
	inset-block-start: 0;
	inset-inline-start: 0;
	inset-inline-end: 0;
	z-index: 30;

	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: stretch;
	gap: 0 var(--navbar-gap-width);
	min-block-size: $navbar-height;

	background: var(--site-background);

	// On a phone the header is in the page flow, so it can grow a second line for the zone name.
	@media screen and (max-width: $tablet) {
		position: sticky;
	}

	@media screen and (min-width: $tablet) {
		--player-frame-scale: .84;
		--navbar-gap-width: 1rem;
		flex-wrap: nowrap;
		padding-inline-start: .5rem;
	}

	&.menu-active {
		@media screen and (max-width: $tablet) {
			z-index: 0;
		}
	}

	// FIXME: notifications should provide a slot for the icon instead, so that we can style it as we want
	:deep(.trigger-button),
	.trigger-button {
		color: var(--wow-gold);
		font-size: var(--navbar-icon-size);
		filter: drop-shadow(1px 1px 0 #000000);

		&:hover {
			color: var(--wow-white);
		}
	}
}

// The header sticks on a phone, so the system message line it carries never lands on a quest row.
.system-text-line {
	display: none;

	@media screen and (max-width: $tablet) {
		display: block;
		flex: 0 0 100%;
		// Below the zone name, which moves to its own line on a phone.
		order: 2;
		block-size: 1.5rem;
	}
}

.game-menu {
	align-self: center;
	flex: 0 0 auto;
}

.player-frame {
	--s: var(--player-frame-scale);

	position: relative;
	display: block;
	inline-size: calc(195px * var(--s));
	block-size: calc(76px * var(--s));

	// The art is the target frame; mirrored it is the player frame, portrait on the left.
	&::after {
		content: '';
		position: absolute;
		inset: 0;
		background: url('#{$wow-textures}/ui/player-frame.png') center / 100% 100% no-repeat;
		transform: scaleX(-1);
		pointer-events: none;
	}
}

.player-portrait {
	position: absolute;
	inset-block-start: calc(6px * var(--s));
	inset-inline-start: calc(8px * var(--s));
	inline-size: calc(60px * var(--s));
	block-size: calc(60px * var(--s));
	border-radius: 50%;
	overflow: hidden;
	background: #1a1410;

	:deep(img) {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}
}

.player-name {
	position: absolute;
	inset-block-start: calc(18px * var(--s));
	inset-inline-start: calc(75px * var(--s));
	inline-size: calc(112px * var(--s));
	block-size: calc(16px * var(--s));
	padding-inline: 2px;
	background: rgba(0, 0, 0, .5);
	@include wow-text-gold;
	font-family: $wow-font;
	// Names up to twelve letters, the game's limit, print at full size. A longer one shrinks
	// to the plate's width instead of being cut off: a letter is about .62em wide.
	font-size: min(calc(10.5px * var(--s) + 2px), calc(108px * var(--s) / (var(--name-length, 12) * .62)));
	line-height: calc(16px * var(--s));
	text-align: center;
	white-space: nowrap;
}

.player-bar {
	position: absolute;
	inset-inline-start: calc(75px * var(--s));
	inline-size: calc(113px * var(--s));
	background: url('#{$wow-textures}/targetingframe/ui-statusbar.png') 0 0 / 100% 100%;
	background-blend-mode: multiply;
}

.player-health {
	inset-block-start: calc(36px * var(--s));
	block-size: calc(9px * var(--s));
	background-color: #00d100;
}

.player-mana {
	inset-block-start: calc(46px * var(--s));
	block-size: calc(9px * var(--s));
	background-color: #1f3fff;
}

// The Main Menu of the Escape key: a dialog box with a header plate and stacked red buttons.
.game-menu :deep(.dropdown-content) {
	@include wow-dialog;
	display: flex;
	flex-direction: column;
	gap: wow-px(2);
	inline-size: wow-px(190);
	padding: wow-px(26) wow-px(14) wow-px(8);
	border-radius: 0;
	overflow: visible;
	box-shadow: none;
}

// Like the game's own menu it opens in the middle of the screen, wherever the unit frame sits.
// The important flags outrank the inline position the dropdown computes for itself.
.game-menu :deep(.dropdown-menu) {
	position: fixed !important;
	inset: 50% auto auto 50% !important;
	transform: translate(-50%, -50%);
	margin: 0;
}

.game-menu-header {
	position: absolute;
	inset-block-start: wow-px(-16);
	inset-inline-start: 50%;
	transform: translateX(-50%);
	inline-size: wow-px(150);
	block-size: wow-px(41);
	padding-block-start: wow-px(8);
	background: url('#{$wow-textures}/ui/dialog-header.png') center / 100% 100% no-repeat;
	@include wow-text-gold;
	font-size: var(--wow-font-size);
	text-align: center;
	white-space: nowrap;
}

.game-menu :deep(.dropdown-item) {
	justify-content: center !important;
	min-block-size: var(--wow-button-height);
	padding: 0 .5rem;
	border-style: solid;
	border-color: transparent;
	border-width: wow-px(6) wow-px(10) wow-px(7);
	@include wow-button-texture('up');
	background: none;
	@include wow-text-gold;
	font-size: var(--wow-font-size);
	line-height: 1;
	text-align: center;

	&:hover:not(.is-disabled) {
		background: none;
		color: var(--wow-white);
	}

	&:active {
		@include wow-button-texture('down');
	}
}

.game-menu :deep(.game-menu-logout),
.game-menu :deep(.game-menu-return) {
	margin-block-start: wow-px(10);
}

.menu-button {
	margin-inline: .35rem auto;
	align-self: center;
	flex: 0 0 auto;
}

.project-title-wrapper {
	margin-inline: auto;
	display: flex;
	align-items: center;
	gap: wow-px(6);
	min-inline-size: 0;

	// A phone has no room beside the unit frame, so the zone name takes its own line below it.
	@media screen and (max-width: $tablet) {
		order: 1;
		flex: 1 0 100%;
		box-sizing: border-box;
		max-inline-size: 100%;
		justify-content: center;
		padding: 0 .5rem .35rem;
	}

	@media screen and (min-width: $tablet) {
		padding-inline: var(--navbar-gap-width);
	}
}

// The zone name, set like the zone text that fades in when you cross a border.
.project-title {
	@include wow-text-gold;
	min-inline-size: 0;
	font-family: $wow-font;
	font-size: 1.25rem;
	line-height: 1.15;
	text-align: center;
	text-shadow: 2px 2px 0 #000000;
	// Long zone names wrap instead of being cut off.
	overflow-wrap: anywhere;

	@media screen and (min-width: $tablet) {
		font-size: 1.6rem;
	}

	&:is(a, button):hover,
	&:is(a, button):focus-visible {
		color: var(--wow-white);
	}
}

.project-title-dropdown {
	flex: 0 0 auto;
	align-self: center;
}

.navbar-end {
	flex: 0 0 auto;
	display: flex;
	align-items: center;
	gap: wow-px(6);
	padding-inline-end: wow-px(6);
}

// The round buttons that ring the minimap: a small icon on a dark disc inside the gold
// tracking border. The border art is 64px with its ring in the top left half.
.navbar-end :deep(.trigger-button) {
	--minimap-icon: url('#{$wow-textures}/minimap/tracking/none.png');

	position: relative;
	flex: 0 0 auto;
	inline-size: wow-px(28);
	block-size: wow-px(28);
	min-inline-size: 0;
	padding: 0;
	border-radius: 50%;
	background:
		var(--minimap-icon) center / wow-px(19) wow-px(19) no-repeat,
		radial-gradient(circle, #17120d 0 62%, transparent 64%);
	color: var(--wow-gold);

	&::after {
		content: '';
		position: absolute;
		// The ring is a little wider than the button and fills the top left of the art, which
		// is drawn at twice the button's size. The box stays small so it never widens the page.
		inset: wow-px(-3);
		pointer-events: none;
		background: url('#{$wow-textures}/minimap/minimap-trackingborder.png') wow-px(3) wow-px(3) / wow-px(56) wow-px(56) no-repeat;
	}

	&:hover,
	&:focus-visible {
		filter: brightness(1.3);
	}

	&:active {
		background-position: center calc(50% + 1px), center;
	}

	> svg {
		display: none;
	}

	@at-root .no-wow-assets & {
		background: none;
		border: 1px solid var(--wow-metal);

		> svg {
			display: block;
			margin: auto;
		}
	}
}

.navbar-end :deep(.notifications .trigger-button) {
	--minimap-icon: url('#{$wow-textures}/minimap/tracking/mailbox.png');
}

.navbar-end .sound-button {
	background:
		url('#{$wow-textures}/common/voicechat-on.png') center / wow-px(19) wow-px(19) no-repeat,
		url('#{$wow-textures}/common/voicechat-speaker.png') center / wow-px(19) wow-px(19) no-repeat,
		radial-gradient(circle, #17120d 0 62%, transparent 64%);

	&.is-muted {
		background:
			url('#{$wow-textures}/common/voicechat-speaker.png') center / wow-px(19) wow-px(19) no-repeat,
			radial-gradient(circle, #17120d 0 62%, transparent 64%);
		filter: grayscale(1) brightness(.75);
	}

	@at-root .no-wow-assets &::before {
		content: '\266A';
	}
}
</style>
