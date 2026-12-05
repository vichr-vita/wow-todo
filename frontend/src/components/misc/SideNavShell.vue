<template>
	<!-- The Classic Interface Options frame: a dialog box with its name plate on top,
	the category list boxed on the left and the selected category's panel on the right,
	and the page's Okay and Cancel buttons in the frame's bottom edge. The frame fills
	the screen and the panel scrolls inside it, as in the game.
	The user settings and the admin panel render their pages in it. -->
	<div class="content-widescreen">
		<div
			ref="frame"
			class="options-frame"
			:class="{'has-title': title}"
			:style="{'--frame-top': `${frameTop}px`}"
		>
			<h1
				v-if="title"
				class="options-title"
			>
				{{ title }}
			</h1>
			<div class="side-nav-shell">
				<nav class="navigation">
					<h2
						:id="categoryLabelId"
						class="category-label"
					>
						{{ $t('misc.category') }}
					</h2>
					<!-- A phone gets the categories as a dropdown so the panel starts on the first screen. -->
					<div class="category-select select">
						<select
							:aria-labelledby="categoryLabelId"
							:value="activeItem?.routeName"
							@change="openCategory"
						>
							<template
								v-for="(group, groupIndex) in groups"
								:key="`group-${groupIndex}`"
							>
								<optgroup
									v-if="group.label"
									:label="group.label"
								>
									<option
										v-for="item in group.items"
										:key="item.routeName"
										:value="item.routeName"
									>
										{{ item.title }}
									</option>
								</optgroup>
								<template v-else>
									<option
										v-for="item in group.items"
										:key="item.routeName"
										:value="item.routeName"
									>
										{{ item.title }}
									</option>
								</template>
							</template>
							<option
								v-for="{url, text} in extraLinks"
								:key="url"
								:value="url"
							>
								{{ text }}
							</option>
						</select>
					</div>
					<div class="category-box">
						<ul class="category-list">
							<template
								v-for="(group, groupIndex) in groups"
								:key="`group-${groupIndex}`"
							>
								<li
									v-if="group.label"
									class="category-group"
								>
									{{ group.label }}
								</li>
								<li
									v-for="item in group.items"
									:key="item.routeName"
									:class="{'is-grouped': group.label}"
								>
									<RouterLink
										v-slot="{href, navigate, isActive, isExactActive}"
										:to="{name: item.routeName}"
										custom
									>
										<a
											:href="href"
											class="navigation-link wow-row"
											:class="{'is-selected': (exact ? isExactActive : isActive) || isAliasActive(item)}"
											:aria-current="(exact ? isExactActive : isActive) || isAliasActive(item) ? 'page' : undefined"
											data-sound="click"
											@click="navigate"
										>
											{{ item.title }}
										</a>
									</RouterLink>
								</li>
							</template>
							<li
								v-for="({url, text}, index) in extraLinks"
								:key="`extra-${index}`"
							>
								<BaseButton
									class="navigation-link wow-row"
									:href="url"
								>
									<span>
										{{ text }}
									</span>
									<Icon
										class="external-icon"
										icon="arrow-up-right-from-square"
									/>
								</BaseButton>
							</li>
						</ul>
					</div>
				</nav>
				<section class="view">
					<div class="view-scroll">
						<RouterView />
					</div>
				</section>
			</div>
			<div
				ref="buttons"
				class="options-buttons"
			/>
		</div>
	</div>
</template>

<script lang="ts">
import type {InjectionKey, Ref} from 'vue'

// A page in the frame teleports its Okay and Cancel buttons to this element.
// Outside the frame it injects nothing and keeps the buttons in place.
export const OPTIONS_BUTTONS_TARGET: InjectionKey<Readonly<Ref<HTMLElement | null>>> = Symbol('optionsButtonsTarget')
</script>

<script setup lang="ts">
import {computed, onMounted, provide, ref, useId, useTemplateRef} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {useEventListener} from '@vueuse/core'

import BaseButton from '@/components/base/BaseButton.vue'

export interface SideNavItem {
	title: string
	routeName: string
	activeRouteNames?: string[]
	// Items sharing a group are listed together under its name, after the ungrouped ones before them.
	group?: string
}

export interface SideNavExtraLink {
	url: string
	text: string
}

const props = withDefaults(defineProps<{
	navigationItems: SideNavItem[]
	extraLinks?: SideNavExtraLink[]
	exact?: boolean
	// Shown on the name plate at the top of the frame.
	title?: string
}>(), {
	extraLinks: () => [],
	exact: false,
	title: '',
})

const route = useRoute()
const router = useRouter()
const categoryLabelId = useId()

// Consecutive items with the same group form one block of the list.
const groups = computed(() => {
	const blocks: {label: string, items: SideNavItem[]}[] = []
	for (const item of props.navigationItems) {
		const label = item.group ?? ''
		const last = blocks.at(-1)
		if (last && last.label === label) {
			last.items.push(item)
		} else {
			blocks.push({label, items: [item]})
		}
	}
	return blocks
})

provide(OPTIONS_BUTTONS_TARGET, useTemplateRef<HTMLElement>('buttons'))

// The frame runs from where the header leaves it to the bottom of the screen.
const frame = useTemplateRef('frame')
const frameTop = ref(0)
function measureFrameTop() {
	if (frame.value) {
		frameTop.value = frame.value.getBoundingClientRect().top + window.scrollY
	}
}
onMounted(measureFrameTop)
useEventListener(window, 'resize', measureFrameTop)

function isAliasActive(item: SideNavItem) {
	return item.activeRouteNames?.includes(route.name as string) ?? false
}

const activeItem = computed(() => props.navigationItems.find(item =>
	(props.exact
		? route.name === item.routeName
		: route.matched.some(record => record.name === item.routeName))
	|| isAliasActive(item),
))

function openCategory(event: Event) {
	const value = (event.target as HTMLSelectElement).value
	const extraLink = props.extraLinks.find(link => link.url === value)
	if (extraLink) {
		window.open(extraLink.url, '_blank', 'noopener')
		return
	}
	router.push({name: value})
}
</script>

<style lang="scss" scoped>
// Drop-downs are UIDropDownMenu: the dark stone label frame and the yellow arrow
// button at its right end.
@mixin dropdown-menu-box {
	border-width: wow-px(9) wow-px(10);
	border-image: url('#{$wow-textures}/ui/dropdown.png') 12 fill stretch;
	background: none;
	box-shadow: none;
	block-size: auto;
	min-block-size: wow-px(32);
	padding-block: 0;
	padding-inline: wow-px(4) wow-px(26);

	&:focus {
		box-shadow: none;
		filter: brightness(1.3);
	}
}

@mixin dropdown-menu-arrow {
	inset-inline-end: wow-px(5);
	inline-size: wow-px(24);
	block-size: wow-px(24);
	margin-block-start: wow-px(-12);
	background: url('#{$wow-textures}/chatframe/ui-chaticon-scrolldown-up.png') center / contain no-repeat;
}

.options-frame {
	@include wow-dialog;
	position: relative;
	display: flex;
	flex-direction: column;
	block-size: calc(100dvh - var(--frame-top, 7rem) - #{wow-px(8)});
	min-block-size: wow-px(380);
	padding: wow-px(10) wow-px(8) wow-px(8);

	&.has-title {
		margin-block-start: wow-px(14);
		padding-block-start: wow-px(26);
	}
}

// The name plate that sits across the frame's top edge.
.options-title {
	position: absolute;
	inset-block-start: wow-px(-22);
	inset-inline-start: 50%;
	transform: translateX(-50%);
	min-inline-size: wow-px(180);
	block-size: wow-px(41);
	margin: 0;
	padding: wow-px(10) wow-px(32) 0;
	background: url('#{$wow-textures}/ui/dialog-header.png') center / 100% 100% no-repeat;
	@include wow-text-gold;
	font-size: var(--wow-font-size);
	font-weight: 400;
	line-height: 1.2;
	text-align: center;
	white-space: nowrap;
}

.side-nav-shell {
	flex: 1 1 0;
	min-block-size: 0;
	display: grid;
	grid-template-columns: wow-px(190) minmax(0, 1fr);
	grid-template-rows: minmax(0, 1fr);
	gap: wow-px(10);

	@media screen and (max-width: $tablet - 1) {
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr);
		gap: wow-px(6);
	}
}

.navigation {
	display: flex;
	flex-direction: column;
	min-block-size: 0;
}

// The Okay and Cancel buttons sit in the frame's bottom edge, right aligned, under the panel.
.options-buttons {
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-end;
	gap: wow-px(4) wow-px(6);
	padding-block-start: wow-px(6);

	&:empty {
		display: none;
	}
}

.category-label {
	@include wow-text-highlight;
	font-size: var(--wow-font-size);
	font-weight: 400;
	margin: 0 0 wow-px(3) wow-px(4);
}

// The category list and the panel are OptionsBoxTemplate boxes: the tooltip border
// drawn at 40 % grey. The border is a layer of its own so it can be dimmed alone.
@mixin options-box {
	position: relative;
	display: grid;
	grid-template-rows: minmax(0, 1fr);
	min-block-size: 0;
	background: rgba(0, 0, 0, .45);

	&::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		border: wow-px(4) solid transparent;
		border-image: url('#{$wow-textures}/frames/tooltip-border.png') 16 / wow-px(16) round;
		opacity: .45;
		pointer-events: none;
	}
}

// The boxed category list: gold names, the selected one on the list highlight.
.category-box {
	@include options-box;
	flex: 1 1 0;

	@media screen and (max-width: $tablet - 1) {
		display: none;
	}
}

.category-list {
	overflow-y: auto;
	padding: wow-px(6);
	list-style: none;
	margin: 0;

	@media screen and (max-width: $tablet - 1) {
		display: none;
	}
}

// A group's name in white, its categories indented under it, like the game's subcategories.
.category-group {
	@include wow-text-highlight;
	margin-block-start: wow-px(8);
	padding: wow-px(1) wow-px(4);
	text-shadow: 1px 1px 0 #000000;
}

.is-grouped .navigation-link {
	padding-inline-start: wow-px(14);
}

.category-select {
	inline-size: 100%;

	select {
		@include dropdown-menu-box;
		inline-size: 100%;
	}

	&.select:not(.is-multiple, .is-loading)::after {
		@include dropdown-menu-arrow;
	}

	@media screen and (min-width: $tablet) {
		display: none;
	}
}

.navigation-link {
	inline-size: 100%;
	min-block-size: wow-px(18);
	padding-block: wow-px(2);
	text-decoration: none;
	line-height: 1.15;
}

.external-icon {
	color: var(--wow-gray);
	font-size: .7em;
}

// The option panel: its own bordered box, sections titled in gold. It scrolls inside the frame.
.view-scroll {
	min-block-size: 0;
	overflow-y: auto;
	padding: wow-px(12) wow-px(14);
}

.view {
	@include options-box;
	min-inline-size: 0;

	// Pages build their sections from cards; inside the panel a card is a titled section, not another dialog box.
	:deep(.card) {
		border: 0;
		border-image: none;
		background: none;
		margin-block-end: wow-px(12);
	}

	:deep(.card-header) {
		border: 0;
	}

	:deep(.card-header-title) {
		padding: 0 0 wow-px(4);
		font-size: 1.15rem;
	}

	// Labels stay near their controls instead of across a wide screen.
	:deep(.card-content) {
		max-inline-size: 48rem;
		padding: wow-px(4) 0 0;
	}

	:deep(.card-footer) {
		border: 0;
		padding: wow-px(6) 0 0;
	}

	// Edit boxes: a black well in the grey stone rim of the glue edit box, one line high.
	// A search box keeps one rim around its tags and input together.
	:deep(.input:not(.multiselect .input, textarea)),
	:deep(.multiselect .input-wrapper) {
		border-width: wow-px(5) wow-px(6);
		border-image: url('#{$wow-textures}/ui/glue-editbox.png') 6 7 fill stretch;
		background: none;
		box-shadow: none;
		min-block-size: wow-px(26);
		block-size: auto;
		padding-block: 0;

		&:focus,
		&:focus-within {
			box-shadow: none;
			filter: brightness(1.35);
		}
	}

	// Classic edit boxes start empty: the gold label above says what goes in.
	:deep(.input::placeholder) {
		color: transparent;
		text-shadow: none;
	}

	:deep(.multiselect .input-wrapper .input) {
		border: 0;
		border-image: none;
		background: none;
		box-shadow: none;
	}

	// The search box's clear button is the game's small panel close button.
	:deep(.multiselect .removal-button) {
		inline-size: wow-px(20);
		block-size: wow-px(20);
		background: url('#{$wow-textures}/ui/close-up.png') center / contain no-repeat;

		svg {
			display: none;
		}

		&:active {
			background-image: url('#{$wow-textures}/ui/close-down.png');
		}
	}

	:deep(.select select) {
		@include dropdown-menu-box;
	}

	:deep(.select:not(.is-multiple, .is-loading)::after) {
		@include dropdown-menu-arrow;
	}

	:deep(.select:active::after) {
		background-image: url('#{$wow-textures}/chatframe/ui-chaticon-scrolldown-down.png');
	}

	// Tables are rosters, like the Who list: column header tabs, no grid lines,
	// the gold highlight under the pointer.
	@media screen and (min-width: $tablet) {
		:deep(table.table) {
			border-collapse: separate;
			border-spacing: 0;

			th {
				position: relative;
				z-index: 0;
				padding: wow-px(3) wow-px(8) wow-px(4);
				border: 0;
				white-space: nowrap;

				&::before {
					content: '';
					position: absolute;
					inset: 0 wow-px(1) wow-px(2);
					z-index: -1;
					border: wow-px(3) solid transparent;
					border-image: url('#{$wow-textures}/ui/column-tab.png') 3 fill stretch;
				}
			}

			td {
				border: 0;
				padding: wow-px(3) wow-px(8);
				vertical-align: middle;
			}

			tbody tr:hover {
				background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat;
				background-blend-mode: screen;
			}
		}
	}

	// A dropdown or edit box is titled in gold, like the game's "Auto Loot Key".
	:deep(label.two-col > span) {
		@include wow-text-gold;
	}

	// On a phone the title sits above its control, as in the game.
	@media screen and (max-width: $tablet - 1) {
		:deep(label.two-col) {
			flex-wrap: wrap;
			gap: wow-px(2);
		}

		:deep(label.two-col > *) {
			flex: 1 0 100%;
		}
	}

	// Option panels keep their buttons game sized, at the bottom right.
	:deep(.button.is-fullwidth) {
		display: flex;
		inline-size: fit-content;
		min-inline-size: wow-px(90);
		margin-inline-start: auto;
	}

	// On a phone a table row becomes a short entry: each cell wraps on, titled by its
	// column (the pages set data-label), and the row's buttons go to the right.
	@media screen and (max-width: $tablet - 1) {
		:deep(.has-horizontal-overflow) {
			overflow: visible;
		}

		:deep(table.table) {
			display: block;

			thead {
				display: none;
			}

			tbody {
				display: block;
			}

			tr {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: wow-px(2) wow-px(10);
				padding-block: wow-px(6);
				border-block-end: 1px solid rgba(107, 100, 87, .35);
			}

			td {
				display: block;
				border: 0;
				padding: 0;
				overflow-wrap: anywhere;
			}

			td:first-child {
				flex-basis: 100%;
			}

			td[data-label]::before {
				content: attr(data-label) ': ';
				color: var(--wow-gold);
			}

			td.has-text-end,
			td.actions {
				margin-inline-start: auto;
			}
		}
	}

	// The panel's descriptions print white, like the game's option blurbs; errors stay red.
	:deep(.help:not(.is-danger)) {
		color: var(--wow-white);
		opacity: .85;
	}
}
</style>
