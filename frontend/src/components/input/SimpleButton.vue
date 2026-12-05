<template>
	<BaseButton
		ref="baseButton"
		class="simple-button"
	>
		<slot />
	</BaseButton>
</template>

<script lang="ts" setup>
import {ref} from 'vue'
import BaseButton from '@/components/base/BaseButton.vue'

const baseButton = ref<InstanceType<typeof BaseButton> | null>(null)

function focus() {
	baseButton.value?.focus()
}

defineExpose({
	focus,
})
</script>

<style lang="scss" scoped>
// A borderless value button, like the clickable values in the character frame:
// plain text that lights up on hover.
.simple-button {
	color: var(--text);
	padding: .25rem .5rem;
	border-radius: 0;
	display: block;
	margin: .1rem 0;
	inline-size: 100%;
	text-align: start;

	&:not(:disabled):hover {
		background: var(--grey-100);
		color: var(--text-strong);
	}
}
</style>
