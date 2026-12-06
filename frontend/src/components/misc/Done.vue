<!-- The "(Complete)" note after a completed quest's title, as the quest log prints it. -->
<template>
	<span
		v-if="isDone"
		class="is-done"
	>({{ $t('task.attributes.done') }})</span>
</template>

<script lang="ts" setup>
withDefaults(defineProps<{
	isDone?: boolean
}>(), {
	isDone: false,
})
</script>

<style lang="scss" scoped>
.is-done {
	color: var(--text-light);
	font-family: $wow-font;
	font-size: 1rem;
	white-space: nowrap;
}
</style>
