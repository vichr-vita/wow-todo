<template>
	<div class="emoji-items">
		<template v-if="items.length">
			<button
				v-for="(item, index) in items"
				:key="item.shortcode"
				:ref="el => setItemRef(el, index)"
				type="button"
				class="emoji-item"
				:class="{ 'is-selected': index === selectedIndex }"
				@click="selectItem(index)"
			>
				<span class="emoji-glyph">{{ item.emoji }}</span>
				<span
					class="emoji-shortcode"
					:title="item.annotation"
				>:{{ item.shortcode }}:</span>
			</button>
		</template>
		<div
			v-else
			class="emoji-item no-results"
		>
			{{ $t('input.editor.emoji.empty') }}
		</div>
	</div>
</template>

<script lang="ts" setup>
import {ref, watch, nextTick, type ComponentPublicInstance} from 'vue'
import type {EmojiEntry} from './emojiData'

const props = defineProps<{
	items: EmojiEntry[]
	command: (item: EmojiEntry) => void
}>()

const selectedIndex = ref(0)
const itemEls = ref<HTMLElement[]>([])

function setItemRef(el: Element | ComponentPublicInstance | null, index: number) {
	if (el instanceof HTMLElement) {
		itemEls.value[index] = el
	}
}

watch(() => props.items, () => {
	selectedIndex.value = 0
	itemEls.value = []
})

watch(selectedIndex, async idx => {
	await nextTick()
	itemEls.value[idx]?.scrollIntoView({block: 'nearest'})
})

function selectItem(index: number) {
	const item = props.items[index]
	if (item) props.command(item)
}

function onKeyDown({event}: {event: KeyboardEvent}): boolean {
	if (props.items.length === 0) return false

	if (event.key === 'ArrowUp') {
		selectedIndex.value = ((selectedIndex.value + props.items.length) - 1) % props.items.length
		return true
	}
	if (event.key === 'ArrowDown') {
		selectedIndex.value = (selectedIndex.value + 1) % props.items.length
		return true
	}
	if (event.key === 'Enter' || event.key === 'Tab') {
		if (event.isComposing) return false
		selectItem(selectedIndex.value)
		return true
	}
	return false
}

defineExpose({onKeyDown})
</script>

<style lang="scss" scoped>
// A UIDropDownMenu of emoji: tooltip box, one row each with the glyph and its shortcode,
// the highlight bar on the selected row.
.emoji-items {
	padding: wow-px(4) wow-px(2);
	position: relative;
	@include wow-tooltip;
	background: rgb(10, 10, 22) padding-box;
	color: var(--wow-white);
	font-family: $wow-font;
	text-shadow: 1px 1px 0 #000000;
	font-size: .85rem;
	min-inline-size: 12rem;
	max-block-size: 300px;
	overflow-y: auto;
}

.emoji-item {
	display: flex;
	align-items: center;
	gap: .5rem;
	margin: 0;
	inline-size: 100%;
	text-align: start;
	background: transparent;
	border-radius: 0;
	border: 0;
	padding: .1rem 1rem .1rem .75rem;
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

.emoji-glyph {
	font-size: 1.1rem;
	flex-shrink: 0;
}

.emoji-shortcode {
	min-inline-size: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
</style>
