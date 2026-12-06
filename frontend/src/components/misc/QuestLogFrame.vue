<!--
	The Classic quest log frame: the stitched dark book panel with a round portrait at
	the top left, a gold title in the title bar, a band for controls below it and the
	bottom button row. Views put their list in the default slot, filters and toggles in
	#controls and red panel buttons in #footer. Without a footer the frame is the plain
	character frame, which has no button row and no scroll bar channel. The close box
	in the top right corner closes the page back to the window it was opened over, and Escape presses it; a
	`collapsible` frame stays on the page and the corner button rolls it up to its title bar instead. With `emitClose` the close box (and Escape)
	emits `close` instead, for a frame the page opens and closes itself.
-->
<template>
	<section
		class="quest-log-frame"
		:class="{'has-footer': $slots.footer && !collapsed, 'is-collapsed': collapsed}"
		:aria-labelledby="titleId"
	>
		<img
			class="portrait"
			:src="portrait"
			alt=""
		>
		<component
			:is="headingLevel"
			:id="titleId"
			class="title-bar"
		>
			{{ title }}
		</component>
		<button
			v-if="emitClose"
			type="button"
			class="close-box"
			:aria-label="$t('misc.close')"
			data-sound="window-close"
			data-escape-close
			@click="$emit('close')"
		/>
		<button
			v-else-if="!collapsible"
			type="button"
			class="close-box"
			:aria-label="$t('misc.close')"
			data-sound="quest-log-close"
			data-escape-close
			@click="closeWindow(router)"
		/>
		<button
			v-else
			type="button"
			class="close-box is-collapse"
			:aria-expanded="!collapsed"
			:aria-controls="bodyId"
			:aria-label="title"
			:data-sound="collapsed ? 'window-open' : 'window-close'"
			@click="collapsed = !collapsed"
		/>
		<div
			v-if="$slots.controls"
			v-show="!collapsed"
			class="controls"
		>
			<slot name="controls" />
		</div>
		<div
			v-show="!collapsed"
			:id="bodyId"
			class="body"
		>
			<slot />
		</div>
		<footer
			v-if="$slots.footer"
			v-show="!collapsed"
			class="footer"
		>
			<slot name="footer" />
		</footer>
	</section>
</template>

<script setup lang="ts">
import {ref, useId} from 'vue'
import {useRouter} from 'vue-router'

import {closeWindow} from '@/router/windowOpener'

withDefaults(defineProps<{
	title: string
	portrait?: string
	headingLevel?: 'h1' | 'h2'
	collapsible?: boolean
	emitClose?: boolean
}>(), {
	portrait: '/wow/textures/questframe/ui-questlog-bookicon.png',
	headingLevel: 'h2',
	collapsible: false,
	emitClose: false,
})

defineEmits<{
	close: []
}>()

const router = useRouter()
const titleId = useId()
const bodyId = useId()
const collapsed = ref(false)
</script>

<style lang="scss" scoped>
// Positions are art pixels measured on frames/panel.png (354x442): the portrait ring
// spans 4-68, the title bar 70-325 at 13-33, the control band 33-70, the content
// well 20-322 from 74 down, and the button row 410-435. frames/panel-plain.png has the
// same top; its content well runs 20-340 and down to 428.
.quest-log-frame {
	@include wow-frame('panel-plain', 78, 32, 16, 70);

	--frame-gutter: #{wow-px(18)};

	display: grid;
	grid-template-rows: minmax(wow-px(20), auto) wow-px(37) auto 1fr auto;
	grid-template-columns: minmax(0, 1fr);
	min-block-size: wow-px(150);
	margin-block-end: 1.5rem;
	padding-block: wow-px(13) wow-px(14);
	color: var(--wow-white);
	text-align: start;

	// Rolled up, only the top and bottom edges of the frame art remain.
	&.is-collapsed {
		min-block-size: wow-px(110);
	}

	&.has-footer {
		--frame-gutter: #{wow-px(36)};

		padding-block-end: wow-px(7);

		&::before {
			border-width: wow-px(74) wow-px(32) wow-px(32) wow-px(70);
			border-image: url('#{$wow-textures}/frames/panel.png') 74 32 32 70 fill stretch;
		}

		// The art's button row is cut into three slots. Most frames carry one or two
		// buttons, so a stretched piece of one slot (30-120 by 409-436) is laid over the
		// two dividers and the row reads as a single bar.
		&::after {
			content: '';
			position: absolute;
			z-index: -1;
			inset-block-end: wow-px(6);
			// stylelint-disable-next-line csstools/use-logical -- the frame art is not mirrored
			left: wow-px(30);
			// stylelint-disable-next-line csstools/use-logical -- the frame art is not mirrored
			right: wow-px(40);
			block-size: wow-px(27);
			pointer-events: none;
			border: 0 solid transparent;
			border-image: url('#{$wow-textures}/frames/panel.png') 409 234 6 30 fill stretch;

			@at-root .no-wow-assets & {
				display: none;
			}
		}
	}
}

// The red close box in the frame's top right corner.
.close-box {
	position: absolute;
	inset-block-start: wow-px(13);
	// stylelint-disable-next-line csstools/use-logical -- the frame art is not mirrored
	right: wow-px(6);
	inline-size: wow-px(21);
	block-size: wow-px(20);
	background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/ui/close-down.png');
	}

	&.is-collapse {
		padding: 0;
		border: 0;
		background-image: url('#{$wow-textures}/ui/collapse-up.png');
		cursor: pointer;

		&:active {
			background-image: url('#{$wow-textures}/ui/collapse-down.png');
		}

		&[aria-expanded='false'] {
			background-image: url('#{$wow-textures}/ui/expand-up.png');

			&:active {
				background-image: url('#{$wow-textures}/ui/expand-down.png');
			}
		}
	}

	&:hover,
	&:focus-visible {
		filter: brightness(1.2);
	}
}

// The art is not mirrored for right-to-left pages, so the portrait stays on the left.
.portrait {
	position: absolute;
	z-index: -2;
	inset-block-start: wow-px(5);
	// stylelint-disable-next-line csstools/use-logical -- the frame art is not mirrored
	left: wow-px(6);
	inline-size: wow-px(60);
	block-size: wow-px(60);
	border-radius: 50%;
	object-fit: cover;
}

.title-bar {
	@include wow-text-gold;
	grid-row: 1;
	margin: 0 wow-px(30) 0 wow-px(70);
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	font-weight: 400;
	line-height: wow-px(20);
	text-align: center;
	// Long guild or zone names wrap rather than widen the page.
	overflow-wrap: anywhere;
}

.controls {
	grid-row: 2;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: .25rem 1rem;
	margin: 0 wow-px(12) 0 wow-px(78);
	font-size: calc(var(--wow-font-size) * .93);

	// A phone frame is too narrow for all controls beside the portrait: the first one
	// stays in the band, the rest wrap below the portrait ring.
	@media screen and (max-width: $tablet) {
		grid-row: 2 / span 2;
		row-gap: wow-px(8);
		margin: wow-px(6) var(--frame-gutter) 0 wow-px(22);

		> :first-child {
			margin-inline-start: wow-px(54);
		}
	}
}

.body {
	grid-row: 4;
	min-inline-size: 0;
	margin: wow-px(8) var(--frame-gutter) wow-px(4) wow-px(22);
}

// A `.roster` table in the frame reads like the guild and who lists: column tab
// headers, gold names, white values and the gold highlight bar under the hovered row.
.body :deep(.roster) {
	inline-size: 100%;
	border-collapse: separate;
	border-spacing: 0;
	color: var(--wow-white);
	text-shadow: 1px 1px 0 #000000;

	th {
		@include wow-text-gold;
		padding: wow-px(2) wow-px(8);
		border-style: solid;
		border-color: transparent;
		border-width: wow-px(3) wow-px(3) wow-px(1);
		border-image: url('#{$wow-textures}/ui/column-tab.png') 6 6 2 6 fill stretch;
		font-size: .85em;
		font-weight: 400;
		text-align: start;
		white-space: nowrap;
	}

	td {
		padding: wow-px(2) wow-px(8);
		vertical-align: middle;
	}

	tbody tr:hover,
	tbody tr:focus-within {
		background:
			linear-gradient(rgba(0, 0, 0, .55), rgba(0, 0, 0, .55)),
			url('#{$wow-textures}/friendsframe/ui-friendsframe-highlightbar.png') center / 100% 100% no-repeat;
	}

	a {
		color: var(--wow-gold);

		&:hover,
		&:focus-visible {
			color: var(--wow-white);
		}
	}
}

.footer {
	grid-row: 5;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: wow-px(4) wow-px(12);
	min-block-size: wow-px(25);
	margin: wow-px(6) wow-px(16) 0;

	:deep(.button) {
		min-block-size: wow-px(22);
	}

	// A lone trailing action sits in the right hand cell, like Close or Exit.
	:deep(.is-end) {
		margin-inline-start: auto;
	}
}
</style>
