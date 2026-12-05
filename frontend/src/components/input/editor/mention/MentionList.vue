<template>
	<div class="mention-items">
		<template v-if="items.length">
			<button
				v-for="(item, index) in items"
				:key="item.id"
				class="mention-item"
				:class="{ 'is-selected': index === selectedIndex }"
				@click="selectItem(index)"
			>
				<span class="mention-name">{{ item.label }}</span>
				<span
					v-if="item.label !== item.username"
					class="mention-username"
				>{{ item.username }}</span>
			</button>
		</template>
		<div
			v-else
			class="mention-item no-results"
		>
			{{ $t('task.mention.noUsersFound') }}
		</div>
	</div>
</template>

<script lang="ts">
/* eslint-disable vue/component-api-style */
import type {PropType} from 'vue'
import type {MentionNodeAttrs} from '@tiptap/extension-mention'


interface MentionItem extends MentionNodeAttrs {
	id: string
	label: string
	username: string
}

export default {
	props: {
		items: {
			type: Array as PropType<MentionItem[]>,
			required: true,
		},

		command: {
			type: Function as PropType<(item: MentionItem) => void>,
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
// A UIDropDownMenu of party members: tooltip box, white names a button high with the
// account name in grey, the highlight bar on the selected entry.
.mention-items {
	padding: wow-px(4) wow-px(2);
	position: relative;
	@include wow-tooltip;
	background: rgb(10, 10, 22) padding-box;
	color: var(--wow-white);
	font-family: $wow-font;
	text-shadow: 1px 1px 0 #000000;
	font-size: .85rem;
	min-inline-size: 10rem;
	max-block-size: 300px;
	overflow-y: auto;
}

.mention-item {
	display: flex;
	align-items: baseline;
	gap: .5rem;
	margin: 0;
	inline-size: 100%;
	text-align: start;
	background: transparent;
	border-radius: 0;
	border: 0;
	padding: 0 1rem 0 .75rem;
	line-height: wow-px(16);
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

.mention-name {
	min-inline-size: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.mention-username {
	flex-shrink: 0;
	font-size: .75rem;
	color: var(--wow-gray);
}
</style>
