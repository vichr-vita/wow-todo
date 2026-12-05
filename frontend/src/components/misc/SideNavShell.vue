<template>
	<!-- The Classic Interface Options frame: a dialog box with its name plate on top,
	the category list boxed on the left and the selected category's panel on the right.
	The user settings and the admin panel render their pages in it. -->
	<div class="content-widescreen">
		<div
			class="options-frame"
			:class="{'has-title': title}"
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
							<option
								v-for="item in navigationItems"
								:key="item.routeName"
								:value="item.routeName"
							>
								{{ item.title }}
							</option>
							<option
								v-for="{url, text} in extraLinks"
								:key="url"
								:value="url"
							>
								{{ text }}
							</option>
						</select>
					</div>
					<ul class="category-list">
						<li
							v-for="(item, index) in navigationItems"
							:key="`nav-${index}`"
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
				</nav>
				<section class="view">
					<RouterView />
				</section>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed, useId} from 'vue'
import {useRoute, useRouter} from 'vue-router'

import BaseButton from '@/components/base/BaseButton.vue'

export interface SideNavItem {
	title: string
	routeName: string
	activeRouteNames?: string[]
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
.options-frame {
	@include wow-dialog;
	position: relative;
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
	display: grid;
	grid-template-columns: wow-px(190) minmax(0, 1fr);
	gap: wow-px(10);
	align-items: start;

	@media screen and (max-width: $tablet - 1) {
		grid-template-columns: minmax(0, 1fr);
	}
}

.category-label {
	@include wow-text-highlight;
	font-size: var(--wow-font-size);
	font-weight: 400;
	margin: 0 0 wow-px(3) wow-px(4);
}

// The boxed category list: tooltip border, gold names, the selected one on the list highlight.
.category-list {
	@include wow-backdrop('tooltip-border', 16, 4, rgba(0, 0, 0, .45));
	padding: wow-px(4);
	list-style: none;
	margin: 0;

	@media screen and (min-width: $tablet) {
		position: sticky;
		inset-block-start: wow-px(8);
		min-block-size: wow-px(300);
	}

	@media screen and (max-width: $tablet - 1) {
		display: none;
	}
}

.category-select {
	inline-size: 100%;

	select {
		inline-size: 100%;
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

// The option panel: its own bordered box, sections titled in gold.
.view {
	@include wow-backdrop('tooltip-border', 16, 4, rgba(0, 0, 0, .45));
	min-inline-size: 0;
	min-block-size: wow-px(300);
	padding: wow-px(10) wow-px(12);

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
