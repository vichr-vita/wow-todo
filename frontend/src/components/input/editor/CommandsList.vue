<template>
	<div class="items">
		<template v-if="items.length">
			<button
				v-for="(item, index) in items"
				:key="index"
				class="item"
				:class="{ 'is-selected': index === selectedIndex }"
				@click="selectItem(index)"
			>
				<Icon :icon="item.icon" />
				<div class="description">
					<p>{{ item.title }}</p>
					<p>{{ item.description }}</p>
				</div>
			</button>
		</template>
		<div
			v-else
			class="item"
		>
			No result
		</div>
	</div>
</template>

<script lang="ts">
/* eslint-disable vue/component-api-style */
import type {PropType} from 'vue'
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

interface CommandItem {
	icon: IconProp
	title: string
	description: string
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
// The slash menu is a Classic dropdown list: a tooltip box with white rows, gold icons
// and the highlight bar on the selected row.
.items {
	padding: 0.2rem;
	position: relative;
	@include wow-tooltip;
	background: rgba(10, 10, 22, .97) padding-box;
	color: var(--wow-white);
	font-family: $wow-font;
	text-shadow: 1px 1px 0 #000000;
	font-size: 0.9rem;
}

.item {
	display: flex;
	align-items: center;
	margin: 0;
	inline-size: 100%;
	text-align: start;
	background: transparent;
	border-radius: 0;
	border: 0;
	padding: 0.2rem 0.4rem;
	color: inherit;
	cursor: pointer;

	&.is-selected {
		background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;
	}

	&:hover:not(.is-selected, .no-results) {
		// The game tints this grey texture with the row's colour; multiply does the same here.
		background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat var(--wow-gold);
		background-blend-mode: multiply;
	}

	> svg {
		box-sizing: border-box;
		inline-size: 2rem;
		block-size: 2rem;
		border: 1px solid var(--wow-metal);
		background: rgba(0, 0, 0, .5);
		padding: .5rem;
		margin-inline-end: .5rem;
		color: var(--wow-gold);
	}
}

.description {
	display: flex;
	flex-direction: column;
	font-size: .9rem;
	color: var(--wow-white);

	p:last-child {
		font-size: .75rem;
		color: var(--wow-header);
	}
}
</style>
