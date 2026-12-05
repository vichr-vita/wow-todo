<template>
	<span class="trash-row-actions">
		<BaseButton
			v-cy="restoreCy"
			:data-trash-action="TRASH_ROW_ACTION.restore"
			class="trash-action"
			:aria-disabled="pending || undefined"
			data-sound="click"
			@click="emit('restore')"
		>
			{{ $t('trash.restore') }}
		</BaseButton>
		<BaseButton
			v-if="canDeleteForever"
			v-cy="deleteForeverCy"
			:data-trash-action="TRASH_ROW_ACTION.deleteForever"
			class="trash-action trash-action--danger"
			:aria-disabled="pending || undefined"
			data-sound="menu-open"
			@click="emit('deleteForever')"
		>
			{{ $t('trash.deleteForever') }}
		</BaseButton>
	</span>
</template>

<script lang="ts">
export const TRASH_ROW_ACTION = {
	restore: 'restore',
	deleteForever: 'delete-forever',
} as const

export type RowAction = typeof TRASH_ROW_ACTION[keyof typeof TRASH_ROW_ACTION]
</script>

<script setup lang="ts">
import BaseButton from '@/components/base/BaseButton.vue'

defineProps<{
	pending: boolean,
	canDeleteForever: boolean,
	restoreCy: string,
	deleteForeverCy: string,
}>()

const emit = defineEmits<{
	restore: [],
	deleteForever: [],
}>()
</script>

<style lang="scss" scoped>
.trash-row-actions {
	display: inline-flex;
	flex-wrap: wrap;
	gap: .25rem .75rem;
}

// Small gold text actions that brighten on hover, like Edit in the guild roster.
.trash-action {
	color: var(--wow-gold);
	font-size: .85em;
	text-shadow: 1px 1px 0 #000000;
	white-space: nowrap;
	transition: color $transition;

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
	}

	&--danger:hover,
	&--danger:focus-visible {
		color: var(--wow-red);
	}
}
</style>
