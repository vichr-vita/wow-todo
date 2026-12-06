<template>
	<BaseButton
		:to="to"
		:disabled="disabled"
		:class="[`pagination-${variant}`, {'is-current': isCurrent}]"
		:data-sound="disabled || isCurrent ? undefined : 'page-turn'"
		@click="emit('click')"
	>
		<span :class="{'is-sr-only': variant !== 'link'}"><slot /></span>
	</BaseButton>
</template>

<script lang="ts" setup>
import type {RouteLocationRaw} from 'vue-router'
import BaseButton from '@/components/base/BaseButton.vue'

// One control of the spellbook style pager: the previous and next arrow buttons,
// or a page number between them. Used by Pagination (route links) and PaginationEmit (events).
withDefaults(defineProps<{
	variant: 'previous' | 'next' | 'link',
	isCurrent?: boolean,
	disabled?: boolean,
	to?: RouteLocationRaw,
}>(), {
	isCurrent: false,
	disabled: false,
	to: undefined,
})

const emit = defineEmits<{
	(e: 'click'): void,
}>()
</script>

<style lang="scss" scoped>
// The spellbook's square gold-rimmed arrow buttons around gold page text.
.pagination-previous,
.pagination-next,
.pagination-link {
	appearance: none;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	position: relative;
	margin: 0 wow-px(4);
	border: 0;
	background: none;
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	-webkit-touch-callout: none;
	user-select: none;

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: 1px;
	}
}

.pagination-previous,
.pagination-next {
	inline-size: wow-px(32);
	block-size: wow-px(32);
	background: center / 100% 100% no-repeat;
	cursor: pointer;

	// The additive square highlight of every Classic icon button.
	&::after {
		content: '';
		position: absolute;
		inset: 0;
		background: url('#{$wow-textures}/buttons/buttonhilight-square.png') center / 100% 100% no-repeat;
		mix-blend-mode: screen;
		opacity: 0;
	}

	&:not([disabled], [aria-disabled='true']):hover::after {
		opacity: 1;
	}

	&[disabled],
	&[aria-disabled='true'] {
		cursor: not-allowed;
	}
}

// BasePagination renders previous, next, then the page list; these orders put the list between them.
.pagination-previous {
	order: -1;
	background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-prevpage-up.png');

	&:active {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-prevpage-down.png');
	}

	&[disabled],
	&[aria-disabled='true'] {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-prevpage-disabled.png');
	}
}

.pagination-next {
	order: 3;
	background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-nextpage-up.png');

	&:active {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-nextpage-down.png');
	}

	&[disabled],
	&[aria-disabled='true'] {
		background-image: url('#{$wow-textures}/buttons/ui-spellbookicon-nextpage-disabled.png');
	}
}

.pagination-link {
	min-inline-size: wow-px(16);
	padding: 0 wow-px(2);
	@include wow-text-gold;

	&:hover {
		color: var(--wow-white);
	}

	&.is-current {
		color: var(--wow-white);
		cursor: default;
	}
}
</style>
