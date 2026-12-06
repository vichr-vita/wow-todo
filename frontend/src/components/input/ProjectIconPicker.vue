<!--
	Picks the WoW item icon of a zone or saved filter, like the icon grid of the Create
	Macros window: a scrolling well of item slots, the first one empty for "no icon".
	The project and saved filter edit forms bind it to the icon they save.
-->
<template>
	<div
		class="project-icon-picker"
		role="radiogroup"
		:aria-label="$t('project.edit.icon')"
	>
		<button
			type="button"
			role="radio"
			class="icon-slot is-none"
			:class="{'is-selected': icon === null}"
			:aria-checked="icon === null"
			:aria-label="$t('project.edit.noIcon')"
			:title="$t('project.edit.noIcon')"
			data-sound="click"
			@click="icon = null"
		/>
		<button
			v-for="name in PROJECT_ICONS"
			:key="name"
			type="button"
			role="radio"
			class="icon-slot"
			:class="{'is-selected': icon === name}"
			:aria-checked="icon === name"
			:aria-label="name"
			:title="name"
			data-sound="click"
			@click="icon = name"
		>
			<img
				:src="projectIconUrl(name)"
				alt=""
				loading="lazy"
			>
		</button>
	</div>
</template>

<script setup lang="ts">
import {PROJECT_ICONS, projectIconUrl} from '@/composables/useProjectIcon'

const icon = defineModel<string | null>({required: true})
</script>

<style lang="scss" scoped>
// The inset well: a dark box with a thin metal border, about five rows tall.
.project-icon-picker {
	display: grid;
	grid-template-columns: repeat(auto-fill, wow-px(36));
	gap: wow-px(10);
	max-block-size: calc(5 * #{wow-px(46)} + #{wow-px(14)});
	overflow-y: auto;
	padding: wow-px(12);
	background: rgba(0, 0, 0, .6);
	border: 1px solid rgba(107, 100, 87, .6);
}

// One action-bar slot: the icon inside the quick slot bevel.
.icon-slot {
	position: relative;
	inline-size: wow-px(36);
	block-size: wow-px(36);
	padding: 0;
	border: 0;
	background: #000000;
	cursor: pointer;

	img {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}

	&::after {
		content: '';
		position: absolute;
		inset: calc(#{wow-px(36)} * -13 / 37);
		background: url('#{$wow-textures}/buttons/ui-quickslot2.png') center / 100% 100% no-repeat;
		pointer-events: none;
	}

	&:hover::before,
	&.is-selected::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		background: url('#{$wow-textures}/buttons/buttonhilight-square.png') center / 100% 100% no-repeat;
		mix-blend-mode: screen;
		pointer-events: none;
	}

	&.is-selected::before {
		background-image: url('#{$wow-textures}/buttons/checkbuttonhilight.png');
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: wow-px(3);
	}

	&.is-none {
		background: url('#{$wow-textures}/buttons/ui-emptyslot.png') center / 160% 160% no-repeat;

		&::after {
			display: none;
		}
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);

		&::after {
			display: none;
		}
	}
}
</style>
