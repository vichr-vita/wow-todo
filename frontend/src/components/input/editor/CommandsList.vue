<template>
	<div class="items">
		<p
			class="items__title"
			aria-hidden="true"
		>
			{{ $t('input.editor.format') }}
		</p>
		<template v-if="items.length">
			<button
				v-for="(item, index) in items"
				:key="index"
				class="item"
				:class="{ 'is-selected': index === selectedIndex }"
				@click="selectItem(index)"
			>
				{{ item.title }}
			</button>
		</template>
		<div
			v-else
			class="item no-results"
		>
			{{ $t('input.editor.noCommand') }}
		</div>
	</div>
</template>

<script lang="ts">
/* eslint-disable vue/component-api-style */
import type {PropType} from 'vue'

// The `/` command list: a Classic drop-down menu of the formatting commands,
// filtered by what follows the slash and driven by the arrow keys and Enter.
interface CommandItem {
	title: string
	command: () => void
}

export default {
	props: {
		items: {
			type: Array as PropType<CommandItem[]>,
			required: true,
		},

		command: {
			type: Function as PropType<(item: CommandItem) => void>,
			required: true,
		},
	},

	data() {
		return {
			selectedIndex: 0,
		}
	},

	watch: {
		items() {
			this.selectedIndex = 0
		},
	},

	methods: {
		onKeyDown({event}: {event: KeyboardEvent}) {
			if (event.key === 'ArrowUp') {
				this.upHandler()
				return true
			}

			if (event.key === 'ArrowDown') {
				this.downHandler()
				return true
			}

			if (event.key === 'Enter') {
				if (event.isComposing) {
					return false
				}
				this.enterHandler()
				return true
			}

			return false
		},

		upHandler() {
			this.selectedIndex = ((this.selectedIndex + this.items.length) - 1) % this.items.length
		},

		downHandler() {
			this.selectedIndex = (this.selectedIndex + 1) % this.items.length
		},

		enterHandler() {
			this.selectItem(this.selectedIndex)
		},

		selectItem(index: number) {
			const item = this.items[index]

			if (item) {
				this.command(item)
			}
		},
	},
}
</script>

<style lang="scss" scoped>
// A UIDropDownMenu: tooltip box, gold title row, white entries a button high,
// the highlight bar on the selected entry.
.items {
	padding: wow-px(4) wow-px(2);
	position: relative;
	@include wow-tooltip;
	background: rgb(10, 10, 22) padding-box;
	color: var(--wow-white);
	font-family: $wow-font;
	text-shadow: 1px 1px 0 #000000;
	font-size: .85rem;
	min-inline-size: 10rem;
}

.items__title,
.item {
	margin: 0;
	padding: 0 1rem 0 .75rem;
	line-height: wow-px(16);
}

.items__title {
	@include wow-text-gold;
}

.item {
	display: block;
	inline-size: 100%;
	text-align: start;
	background: transparent;
	border-radius: 0;
	border: 0;
	color: inherit;
	font-family: inherit;
	font-size: inherit;
	cursor: pointer;

	&.is-selected {
		background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;
	}

	&:hover:not(.is-selected, .no-results) {
		// The game tints this grey texture with the row's colour; multiply does the same here.
		background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat var(--wow-gold);
		background-blend-mode: multiply;
	}

	&.no-results {
		color: var(--wow-gray);
		cursor: default;
	}
}
</style>
