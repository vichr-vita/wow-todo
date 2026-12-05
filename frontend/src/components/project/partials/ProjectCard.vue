<template>
	<div
		class="project-card"
		:class="{'is-archived': project.is_archived, 'has-color': Boolean(project.hex_color)}"
		:style="{
			'--zone-art': `url(${blurHashUrl || defaultArt})`,
			'--zone-color': project.hex_color ? `#${project.hex_color.replace('#', '')}` : undefined,
		}"
	>
		<div
			class="zone-art"
			aria-hidden="true"
		/>
		<div
			class="project-background background-fade-in"
			:class="{'is-visible': background}"
			:style="{'background-image': background ? `url(${background})` : undefined}"
		/>
		<span
			v-if="project.is_archived"
			class="archived-label"
		>{{ $t('project.archived') }}</span>

		<div
			class="project-title"
			aria-hidden="true"
		>
			<span class="project-title-text">
				<span
					v-if="project.id < -1"
					class="saved-filter-icon icon"
				>
					<Icon icon="filter" />
				</span>
				{{ titleParts.head }}<span :class="{'title-tail': project.is_shared}">{{ titleParts.tail }}<span
					v-if="project.is_shared"
					v-tooltip="$t('project.sharedWithOthers')"
					class="shared-icon"
				><Icon icon="users" /></span></span>
			</span>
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
		<div class="project-actions">
			<BaseButton
				v-if="!project.is_archived && project.id > -1"
				class="favorite"
				:aria-label="project.is_favorite ? $t('project.unfavorite') : $t('project.favorite')"
				:class="{'is-favorite': project.is_favorite}"
				@click.prevent.stop="toggleProjectFavorite"
			>
				<Icon :icon="project.is_favorite ? 'star' : ['far', 'star']" />
			</BaseButton>
			<ProjectSettingsDropdown
				v-if="typeof project.max_permission === 'number' && project.max_permission > PERMISSIONS.READ"
				class="settings-dropdown"
				:project="project"
			/>
		</div>
	</div>
</template>

<script lang="ts" setup>
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'
import {usePatchProjectFavoriteMutation, type ProjectResponse} from '@/client/queries/projects'

import BaseButton from '@/components/base/BaseButton.vue'
import ProjectSettingsDropdown from '@/components/project/ProjectSettingsDropdown.vue'
import {PERMISSIONS} from '@/constants/permissions'

import {useProjectBackground} from '@/composables/useProjectBackground'
import {getProjectTitle} from '@/helpers/getProjectTitle'
import {htmlToPreviewText} from '@/helpers/htmlToPreviewText'

const props = defineProps<{
	project: ProjectResponse,
}>()

const {background, blurHashUrl} = useProjectBackground(() => props.project)

// Zones without an uploaded background get one of the Classic loading screen paintings,
// picked by id so a zone keeps its painting.
const ZONE_ART = ['easternkingdom', 'kalimdor', 'excavation', 'oldironforge', 'ruinsoflordaeron', 'zephrasisle', 'dalaran']
const defaultArt = computed(() => `/wow/backgrounds/${ZONE_ART[Math.abs(props.project.id) % ZONE_ART.length]}.jpg`)

const favoriteMutation = usePatchProjectFavoriteMutation()

async function toggleProjectFavorite() {
	if (props.project.id <= 0 || props.project.is_archived) {
		return
	}
	await favoriteMutation.mutateAsync({id: props.project.id, isFavorite: !props.project.is_favorite})
}

const {t} = useI18n()
// The title is aria-hidden, so the shared state has to be in the link label.
const buttonLabel = computed(() => props.project.is_shared
	? `${props.project.title}, ${t('project.sharedWithOthers')}`
	: props.project.title)

// Keeps the icon on the same line as the last word.
const titleParts = computed(() => {
	const title = getProjectTitle(props.project)
	const split = title.lastIndexOf(' ') + 1
	return {head: title.slice(0, split), tail: title.slice(split)}
})

const textOnlyDescription = computed(() => htmlToPreviewText(props.project.description ?? ''))
</script>

<style lang="scss" scoped>
// A zone is a stone plate from the dialog frames with the zone painting behind its
// name in gold zone text. The project colour is the gem beside the name.
.project-card {
	@include wow-dialog;
	position: relative;
	isolation: isolate;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: .5rem;
	container-type: size;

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

.archived-label {
	@include wow-text-highlight;
	position: absolute;
	inset-block-start: .25rem;
	inset-inline-start: .5rem;
	font-size: .75rem;
	pointer-events: none;
}

.project-title {
	z-index: 1;
	inline-size: 100%;
	color: var(--wow-gold);
	font-family: $wow-font;
	font-size: 1.35rem;
	font-weight: 400;
	line-height: 1.15;
	text-align: center;
	pointer-events: none;
	// Not text-shadow on the clamped text: the clamp would clip it.
	filter: drop-shadow(0 0 2px #000000) drop-shadow(1px 1px 1px #000000);
}

.project-title-text {
	overflow: hidden;
	text-overflow: ellipsis;
	word-break: break-word;
	padding-block-end: .25rem;
	margin-block-end: -.25rem;

	display: -webkit-box;
	-webkit-line-clamp: 3;
	-webkit-box-orient: vertical;

	.has-color &::before {
		content: '';
		display: inline-block;
		inline-size: .45em;
		block-size: .45em;
		margin-inline-end: .35em;
		vertical-align: middle;
		background: var(--zone-color);
		box-shadow: 0 0 0 1px #000000;
		transform: rotate(45deg);
	}
}

.project-button {
	z-index: 2;
}

.project-actions {
	position: absolute;
	z-index: 3;
	inset-block-start: .25rem;
	inset-inline-end: .35rem;
	display: flex;
	align-items: center;
	gap: .5rem;
	color: var(--wow-white);
	filter: drop-shadow(1px 1px 0 #000000);
}

.favorite,
.settings-dropdown {
	transition: opacity $transition, color $transition;
	opacity: 1;

	&:hover {
		color: var(--wow-gold);
	}

	&.is-favorite {
		display: inline-block;
		opacity: 1;
		color: var(--wow-gold);
	}
}

@media(hover: hover) and (pointer: fine) {
	.project-card .favorite:not(.is-favorite),
	.project-card .settings-dropdown {
		opacity: 0;
	}

	.project-card:hover .favorite,
	.project-card:hover .settings-dropdown,
	.project-card:focus-within .settings-dropdown,
	.settings-dropdown:has([aria-expanded="true"]) {
		opacity: 1;
	}
}

.background-fade-in {
	opacity: 0;
	transition: opacity $transition, filter $transition;
	transition-delay: $transition-duration * 2; // To fake an appearing background

	&.is-visible {
		opacity: 1;
	}
}

.title-tail {
	white-space: nowrap;
}

.shared-icon {
	pointer-events: auto;
	margin-inline-start: .375rem;
	font-size: .875rem;
	opacity: .7;
}

.saved-filter-icon {
	color: var(--wow-gold);
	font-size: .75em;
}
</style>
