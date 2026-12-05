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
				<UserAvatar
					:user="item"
					:size="32"
					class="mention-avatar"
				/>
				<div class="mention-info">
					<p class="mention-name">
						{{ item.label }}
					</p>
					<p
						v-if="item.label !== item.username"
						class="mention-username"
					>
						@{{ item.username }}
					</p>
				</div>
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

import UserAvatar from '@/components/misc/UserAvatar.vue'

interface MentionItem extends MentionNodeAttrs {
	id: string
	label: string
	username: string
}

export default {
	components: {UserAvatar},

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
// A Classic dropdown list: tooltip box, white rows, the highlight bar on the selected row.
.mention-items {
	padding: 0.2rem;
	position: relative;
	@include wow-tooltip;
	background: rgba(10, 10, 22, .97) padding-box;
	color: var(--wow-white);
	font-family: $wow-font;
	text-shadow: 1px 1px 0 #000000;
	font-size: 0.9rem;
	min-inline-size: 200px;
	max-block-size: 300px;
	overflow-y: auto;
}

.mention-item {
	display: flex;
	align-items: center;
	margin: 0;
	inline-size: 100%;
	text-align: start;
	background: transparent;
	border-radius: 0;
	border: 0;
	padding: 0.4rem 0.6rem;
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
	
	&.no-results {
		color: var(--wow-gray);
		cursor: default;
	}
}

.mention-avatar {
	inline-size: 32px;
	block-size: 32px;
	border-radius: 50%;
	margin-inline-end: 0.75rem;
	flex-shrink: 0;
}

.mention-info {
	display: flex;
	flex-direction: column;
	min-inline-size: 0;
	flex: 1;
	
	p {
		margin: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
}

.mention-name {
	font-size: 0.9rem;
	color: var(--wow-white);
}

.mention-username {
	font-size: 0.75rem;
	color: var(--wow-header);
}
</style>
