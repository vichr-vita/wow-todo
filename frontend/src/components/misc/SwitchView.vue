<template>
	<component
		:is="is"
		class="switch-view"
	>
		<slot />
	</component>
</template>

<script setup lang="ts">
import type {Component} from 'vue'

withDefaults(defineProps<{
	is?: string | Component,
}>(), {
	is: 'div',
})
</script>

<style lang="scss" scoped>
// View tabs are the character frame's tabs, turned upside down so they sit on top of a frame.
.switch-view {
	display: inline-flex;
	align-items: flex-end;
	font-family: $wow-font;
	font-size: calc(var(--wow-font-size) - 2px);
}

::v-slotted(.switch-view-button) {
	position: relative;
	isolation: isolate;
	display: flex;
	align-items: center;
	justify-content: center;
	min-inline-size: wow-px(76);
	block-size: wow-px(30);
	padding: wow-px(4) wow-px(16) 0;
	margin-inline-end: wow-px(-6);
	white-space: nowrap;
	@include wow-text-gold;

	&::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		border-style: solid;
		border-color: transparent;
		border-width: 0 wow-px(18);
		border-image: url('#{$wow-textures}/ui/tab-inactive.png') 0 18 fill stretch;
		transform: scaleY(-1);
	}

	&:hover {
		color: var(--wow-white);
	}

	&.is-active {
		block-size: wow-px(36);
		color: var(--wow-white);
		z-index: 1;

		&::before {
			border-image-source: url('#{$wow-textures}/ui/tab-active.png');
		}
	}

	@at-root .no-wow-assets &::before {
		border: 1px solid var(--wow-metal);
		border-block-end: 0;
		border-image: none;
		transform: none;
		background: var(--wow-surface);
	}
}
</style>
