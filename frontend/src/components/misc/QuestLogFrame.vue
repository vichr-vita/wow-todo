<!--
	The Classic quest log frame: the stitched dark book panel with a round portrait at
	the top left, a gold title in the title bar, a band for controls below it and the
	bottom button row. Views put their list in the default slot, filters and toggles in
	#controls and red panel buttons in #footer.
-->
<template>
	<section
		class="quest-log-frame"
		:class="{'has-footer': $slots.footer}"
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
		<div
			v-if="$slots.controls"
			class="controls"
		>
			<slot name="controls" />
		</div>
		<div class="body">
			<slot />
		</div>
		<footer
			v-if="$slots.footer"
			class="footer"
		>
			<slot name="footer" />
		</footer>
	</section>
</template>

<script setup lang="ts">
import {useId} from 'vue'

withDefaults(defineProps<{
	title: string
	portrait?: string
	headingLevel?: 'h1' | 'h2'
}>(), {
	portrait: '/wow/textures/questframe/ui-questlog-bookicon.png',
	headingLevel: 'h2',
})

const titleId = useId()
</script>

<style lang="scss" scoped>
// Positions are art pixels measured on frames/panel.png (354x442): the portrait ring
// spans 4-68, the title bar 70-325 at 13-33, the control band 33-70, the content
// well 20-322 from 74 down, and the button row 410-435.
.quest-log-frame {
	@include wow-frame('panel', 74, 32, 32, 70);
	display: grid;
	grid-template-rows: minmax(wow-px(20), auto) wow-px(37) auto 1fr auto;
	grid-template-columns: minmax(0, 1fr);
	min-block-size: wow-px(150);
	margin-block-end: 1.5rem;
	padding-block: wow-px(13) wow-px(36);
	color: var(--wow-white);
	text-align: start;

	&.has-footer {
		padding-block-end: wow-px(7);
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

	@media screen and (max-width: $tablet) {
		grid-row: 3;
		margin: wow-px(8) wow-px(36) 0 wow-px(22);
	}
}

.body {
	grid-row: 4;
	min-inline-size: 0;
	margin: wow-px(8) wow-px(36) wow-px(4) wow-px(22);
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
