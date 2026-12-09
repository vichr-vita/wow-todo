<!--
	A zone on the zones page and the overview. As a tile (the default) it is the zone
	painting behind its name in gold zone text, with "(Shared with others)" or
	"(Archived)" under it the way the zone entry text prints "(Contested Territory)".
	As an item (saved filters and Tracked) it is a merchant item button: an icon slot
	beside a name plate. The zone menu opens on right click or long press, and keyboard
	users reach it through the hidden menu button.
-->
<template>
	<div
		class="project-card"
		:class="[`is-${variant}`, {'is-archived': project.is_archived}]"
		:style="variant === 'tile' ? {'--zone-art': `url(${blurHashUrl || defaultArt})`} : undefined"
		@contextmenu="openMenu"
	>
		<template v-if="variant === 'tile'">
			<div
				class="zone-art"
				aria-hidden="true"
			/>
			<div
				class="project-background background-fade-in"
				:class="{'is-visible': background}"
				:style="{'background-image': background ? `url(${background})` : undefined}"
			/>
		</template>
		<img
			v-else
			class="item-icon"
			:src="listIcon ?? '/wow/textures/icons/inv_misc_map_01.png'"
			alt=""
		>

		<div
			class="project-title"
			aria-hidden="true"
		>
			<span class="project-title-text">
				<img
					v-if="listIcon && variant === 'tile'"
					class="list-icon"
					:src="listIcon"
					alt=""
				>{{ getProjectTitle(project) }}
			</span>
			<span
				v-if="subtitle"
				class="project-subtitle"
			>{{ variant === 'tile' ? `(${subtitle})` : subtitle }}</span>
		</div>
		<BaseButton
			class="project-button"
			:aria-label="buttonLabel"
			:title="textOnlyDescription"
			:to="{
				name: 'project.index',
				params: { projectId: project.id}
			}"
		/>
		<ProjectSettingsDropdown
			v-if="hasMenu"
			ref="settingsMenu"
			class="tile-menu"
			:project="project"
		>
			<template #trigger="{toggleOpen, open}">
				<button
					type="button"
					class="tile-menu-trigger is-sr-only"
					:aria-expanded="open"
					@click="toggleOpen"
				>
					{{ $t('project.openSettingsMenu') }}
				</button>
			</template>
		</ProjectSettingsDropdown>
	</div>
</template>

<script lang="ts" setup>
import {computed, useTemplateRef} from 'vue'
import {useI18n} from 'vue-i18n'
import {isFavoritesPseudoProject, isSavedFilterProject, type ProjectResponse} from '@/client/queries/projects'

import BaseButton from '@/components/base/BaseButton.vue'
import ProjectSettingsDropdown from '@/components/project/ProjectSettingsDropdown.vue'
import {PERMISSIONS} from '@/constants/permissions'

import {useProjectBackground} from '@/composables/useProjectBackground'
import {projectIconUrl, useProjectIcon} from '@/composables/useProjectIcon'
import {getProjectTitle} from '@/helpers/getProjectTitle'
import {contextMenuPoint} from '@/helpers/contextMenu'
import {htmlToPreviewText} from '@/helpers/htmlToPreviewText'

const props = withDefaults(defineProps<{
	project: ProjectResponse,
	variant?: 'tile' | 'item',
}>(), {
	variant: 'tile',
})

const {background, blurHashUrl} = useProjectBackground(() => props.project)

// Zones without an uploaded background get one of the Classic loading screen paintings,
// picked by id so a zone keeps its painting.
const ZONE_ART = ['easternkingdom', 'kalimdor', 'excavation', 'oldironforge', 'ruinsoflordaeron', 'zephrasisle', 'dalaran']
const defaultArt = computed(() => `/wow/backgrounds/${ZONE_ART[Math.abs(props.project.id) % ZONE_ART.length]}.jpg`)

// Zones, saved filters and Tracked carry the same item icons as in the zone sidebar.
const customIcon = useProjectIcon(() => props.project.id)
const listIcon = computed(() => {
	if (customIcon.value) {
		return projectIconUrl(customIcon.value)
	}
	if (isFavoritesPseudoProject(props.project)) {
		return '/wow/textures/icons/inv_jewelry_talisman_01.png'
	}
	return isSavedFilterProject(props.project) ? '/wow/textures/icons/inv_misc_spyglass_02.png' : undefined
})

const {t} = useI18n()
// Tracked's description comes from the server in web copy, so it gets the app's own line.
const textOnlyDescription = computed(() => isFavoritesPseudoProject(props.project)
	? t('project.favoriteDescription')
	: htmlToPreviewText(props.project.description ?? ''))
// Tiles name the zone's standing; items show the filter's description like a price line.
const subtitle = computed(() => {
	if (props.project.is_archived) {
		return t('project.archived')
	}
	if (props.variant === 'item') {
		return textOnlyDescription.value
	}
	return props.project.is_shared ? t('project.sharedWithOthers') : ''
})

// The title is aria-hidden, so the shared state has to be in the link label.
const buttonLabel = computed(() => props.project.is_shared
	? `${props.project.title}, ${t('project.sharedWithOthers')}`
	: props.project.title)


const hasMenu = computed(() => typeof props.project.max_permission === 'number' && props.project.max_permission > PERMISSIONS.READ)

const settingsMenu = useTemplateRef('settingsMenu')

// Right click, or a long press on touch screens, opens the zone menu at the tile's corner.
function openMenu(event: MouseEvent) {
	const point = contextMenuPoint(event)
	if (!settingsMenu.value || point === null) {
		return
	}
	event.preventDefault()
	void settingsMenu.value.openAt(point)
}
</script>

<style lang="scss" scoped>
.project-card {
	position: relative;
	isolation: isolate;
	display: flex;

	&:hover,
	&:focus-within {
		.project-title {
			color: var(--wow-white);
		}

		.project-background {
			filter: brightness(1.2);
		}
	}

	&.is-archived {
		filter: grayscale(1) brightness(.7);

		.project-title {
			color: var(--wow-gray);
		}
	}
}

// A zone tile is a stone plate from the dialog frames with the zone painting behind
// its name in gold zone text.
.is-tile {
	@include wow-dialog;
	align-items: center;
	justify-content: center;
	padding: .5rem .75rem;
	container-type: size;
}

// An item is the merchant window's button: the icon in its slot and the name on the
// dark label plate beside it.
.is-item {
	align-items: stretch;
	gap: wow-px(3);
	min-block-size: wow-px(39);

	.item-icon {
		flex: 0 0 auto;
		inline-size: wow-px(39);
		block-size: wow-px(39);
		border: 1px solid #000000;
		box-shadow: 0 0 0 1px rgba(107, 100, 87, .9);
	}

	&:hover .item-icon,
	&:focus-within .item-icon {
		filter: brightness(1.3);
	}

	.project-title {
		align-items: flex-start;
		justify-content: center;
		min-inline-size: 0;
		padding: wow-px(2) wow-px(8);
		// The label plate fills the left 108x40 of its 128x64 texture.
		background: url('#{$wow-textures}/merchantframe/ui-merchant-labelslots.png') 0 0 / calc(100% * 128 / 108) calc(100% * 64 / 40) no-repeat;
		font-size: var(--wow-font-size);
		text-align: start;
		text-wrap: wrap;
		filter: none;
		text-shadow: 1px 1px 0 #000000;

		@at-root .no-wow-assets & {
			border: 1px solid var(--wow-metal);
			background: rgba(0, 0, 0, .7);
		}
	}

	// A long subtitle wraps under the name, like a two-line spell name in the spellbook.
	.project-subtitle {
		display: block;
		max-inline-size: 100%;
		font-size: .8em;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
}

.zone-art,
.project-background,
.project-button {
	position: absolute;
	inset: 0;
}

// The loading screen paintings carry black bands above and below the art, which
// covers the middle 70% of their height: fit by height and let the sides overflow,
// or on very wide plates fit by width so the bands fall outside.
.zone-art {
	z-index: -1;
	background:
		linear-gradient(rgba(0, 0, 0, .15), rgba(0, 0, 0, .55)),
		var(--zone-art) center / auto 145% no-repeat,
		var(--wow-surface);

	@container (min-aspect-ratio: 254 / 100) {
		background-size: auto, 100% auto, auto;
	}
}

.project-background {
	z-index: -1;
	background-size: cover;
	background-repeat: no-repeat;
	background-position: center;
}

// Zone text scales with the plate so a two word name stays on one line.
.project-title {
	z-index: 1;
	flex: 1 1 auto;
	display: flex;
	flex-direction: column;
	align-items: center;
	inline-size: 100%;
	color: var(--wow-gold);
	font-family: $wow-font;
	font-size: clamp(1.1rem, 8.5cqi, 1.6rem);
	font-weight: 400;
	line-height: 1.15;
	text-align: center;
	text-wrap: balance;
	pointer-events: none;
	filter: drop-shadow(0 0 2px #000000) drop-shadow(1px 1px 1px #000000);
}

// A long name wraps over as many lines as it needs; it is never cut off.
.project-title-text {
	overflow-wrap: anywhere;
}

.list-icon {
	inline-size: 1em;
	block-size: 1em;
	margin-inline-end: .3em;
	vertical-align: -.12em;
	border: 1px solid #000000;
}

.project-subtitle {
	color: var(--wow-white);
	font-size: max(.65em, .8rem);
}

.project-button {
	z-index: 2;
}

// The menu hangs from the tile's top right corner.
.tile-menu {
	position: absolute;
	z-index: 3;
	inset-block-start: .25rem;
	inset-inline-end: .25rem;
}

// Each tile isolates its stacking, so the tile with the open menu rises above its
// neighbours, or they would paint over the menu.
.project-card:has(.tile-menu-trigger[aria-expanded='true']) {
	z-index: 5;
}

// The menu trigger is visually hidden, so the tile shows where keyboard focus is.
.project-card:has(.tile-menu-trigger:focus-visible) {
	outline: 2px solid var(--wow-gold);
}

.background-fade-in {
	opacity: 0;
	transition: opacity $transition, filter $transition;
	transition-delay: $transition-duration * 2; // To fake an appearing background

	&.is-visible {
		opacity: 1;
	}
}
</style>
