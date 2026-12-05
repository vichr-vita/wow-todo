<template>
	<div class="wow-scroll">
		<div
			ref="viewport"
			class="wow-scroll__viewport"
			@scroll.passive="measure"
		>
			<div ref="content">
				<slot />
			</div>
		</div>
		<div class="wow-scroll__bar">
			<button
				type="button"
				tabindex="-1"
				aria-hidden="true"
				class="wow-scroll__button is-up"
				:disabled="atTop"
				@click="page(-1)"
			/>
			<div
				class="wow-scroll__track"
				aria-hidden="true"
			>
				<span
					v-if="!(atTop && atBottom)"
					class="wow-scroll__knob"
					:style="{insetBlockStart: `calc((100% - var(--knob-size)) * ${progress})`}"
				/>
			</div>
			<button
				type="button"
				tabindex="-1"
				aria-hidden="true"
				class="wow-scroll__button is-down"
				:disabled="atBottom"
				@click="page(1)"
			/>
			<!-- Under the down arrow, as the chat frame's jump-to-bottom button sits. -->
			<slot name="bar-end" />
		</div>
	</div>
</template>

<script setup lang="ts">
// A scrolling pane with the Classic scroll bar: gold arrow buttons and a square knob in a
// gutter beside the content. The pane still scrolls natively (wheel, touch, keyboard);
// the bar only mirrors the position and pages on click. The `bar-end` slot puts a control
// under the bar's down arrow.
import {ref} from 'vue'
import {useResizeObserver} from '@vueuse/core'

const viewport = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const atTop = ref(true)
const atBottom = ref(true)
const progress = ref(0)

function measure() {
	const element = viewport.value
	if (!element) {
		return
	}
	const range = element.scrollHeight - element.clientHeight
	atTop.value = element.scrollTop <= 0
	atBottom.value = element.scrollTop >= range - 1
	progress.value = range > 0 ? element.scrollTop / range : 0
}

function page(direction: 1 | -1) {
	const element = viewport.value
	element?.scrollBy({top: direction * element.clientHeight * .8})
}

useResizeObserver(viewport, measure)
useResizeObserver(content, measure)

defineExpose({
	// The scrolling element, for callers that observe or drive the scroll position.
	viewport,
	scrollToTop: () => viewport.value?.scrollTo({top: 0}),
})
</script>

<style lang="scss" scoped>
.wow-scroll {
	// The width of the gutter that holds the bar, in art pixels of the surrounding frame.
	--bar-width: #{wow-px(18)};
	--knob-size: #{wow-px(16)};

	display: flex;
	min-block-size: 0;
}

.wow-scroll__viewport {
	flex: 1 1 auto;
	min-inline-size: 0;
	overflow-y: auto;
	scrollbar-width: none;

	&::-webkit-scrollbar {
		display: none;
	}
}

.wow-scroll__bar {
	flex: 0 0 var(--bar-width);
	display: flex;
	flex-direction: column;
	align-items: center;
	margin-inline-start: var(--bar-gap, 0);
}

.wow-scroll__button {
	flex: 0 0 auto;
	inline-size: var(--bar-width);
	block-size: var(--knob-size);
	padding: 0;
	border: 0;
	background: center / 100% 100% no-repeat;
	cursor: pointer;

	&.is-up {
		background-image: url('#{$wow-textures}/ui/scroll-up-up.png');

		&:active {
			background-image: url('#{$wow-textures}/ui/scroll-up-down.png');
		}

		&:disabled {
			background-image: url('#{$wow-textures}/ui/scroll-up-disabled.png');
		}
	}

	&.is-down {
		background-image: url('#{$wow-textures}/ui/scroll-down-up.png');

		&:active {
			background-image: url('#{$wow-textures}/ui/scroll-down-down.png');
		}

		&:disabled {
			background-image: url('#{$wow-textures}/ui/scroll-down-disabled.png');
		}
	}

	&:disabled {
		cursor: default;
	}
}

.wow-scroll__track {
	position: relative;
	flex: 1 1 auto;
	inline-size: var(--bar-width);
}

.wow-scroll__knob {
	position: absolute;
	inset-inline-start: 0;
	inline-size: var(--bar-width);
	block-size: var(--knob-size);
	background: url('#{$wow-textures}/ui/scroll-knob.png') center / 100% 100% no-repeat;
}
</style>
