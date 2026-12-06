<template>
	<progress
		class="progress-bar"
		:class="{
			'is-small': isSmall,
			'is-primary': isPrimary,
		}"
		:value="value"
		max="100"
	>
		{{ value === undefined ? '' : `${value}%` }}
	</progress>
</template>

<script setup lang="ts">
// an omitted value renders the browser's indeterminate bar
withDefaults(defineProps<{
	value?: number
	isSmall?: boolean
	isPrimary?: boolean
}>(), {
	value: undefined,
	isSmall: false,
	isPrimary: false,
})
</script>

<style lang="scss" scoped>
// A Classic status bar: the flat status bar texture tinted by colour inside the thin
// stone border of the skill bars. An unknown value shows an empty bar, never a looping one.
.progress-bar {
	--progress-height: #{wow-px(14)};
	--progress-value-background-color: #0050ff;

	appearance: none;
	box-sizing: border-box;
	border-style: solid;
	border-color: transparent;
	border-width: wow-px(4);
	border-image: url('#{$wow-textures}/ui/skill-bar-border.png') 5 stretch;
	border-radius: 0;
	block-size: var(--progress-height);
	padding: 0;
	min-inline-size: 6vw;
	background: rgba(0, 0, 0, .75) padding-box;
	color: transparent;

	inline-size: 50px;
	margin: 0 .5rem 0 0;
	flex: 3 1 auto;

	@media screen and (max-width: $tablet) {
		margin: 0.5rem 0 0;
		order: 1;
		inline-size: 100%;
	}

	&::-webkit-progress-bar {
		background: transparent;
	}

	&::-webkit-progress-value {
		background: url('#{$wow-textures}/targetingframe/ui-statusbar.png') 0 0 / 100% 100%, var(--progress-value-background-color);
		background-blend-mode: multiply;
	}

	&::-moz-progress-bar {
		background: url('#{$wow-textures}/targetingframe/ui-statusbar.png') 0 0 / 100% 100%, var(--progress-value-background-color);
		background-blend-mode: multiply;
	}

	&.is-primary {
		--progress-value-background-color: var(--wow-gold);
	}

	&.is-small {
		--progress-height: #{wow-px(11)};
		border-width: wow-px(3);
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}
</style>
