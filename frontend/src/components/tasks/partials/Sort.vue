<template>
	<BaseButton
		class="sort"
		:class="`is-${order}`"
		:aria-label="label ? $t('project.table.sortBy', {column: label}) : $t('project.list.sort')"
	/>
</template>

<script setup lang="ts">
import BaseButton from '@/components/base/BaseButton.vue'

// The small gold sort arrow of a Classic list column header (Who list, auction browse).
withDefaults(defineProps<{
	order?: 'asc' | 'desc' | 'none'
	label?: string
}>(), {
	order: 'none',
	label: undefined,
})
</script>

<style lang="scss" scoped>
.sort {
	display: inline-block;
	inline-size: wow-px(12);
	block-size: wow-px(12);
	vertical-align: middle;
	background: url('#{$wow-textures}/buttons/arrow-down-up.png') center / contain no-repeat;

	&.is-asc {
		background-image: url('#{$wow-textures}/buttons/arrow-up-up.png');
	}

	// Unsorted columns keep a dim arrow so the header still reads as clickable.
	&.is-none {
		opacity: .4;
	}

	&:hover {
		opacity: 1;
	}
}
</style>
