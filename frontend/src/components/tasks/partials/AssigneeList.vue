<!--
	The party of a quest as a line of names, the way a roster prints them. With
	`can-remove` every name carries the small red close button that takes the member out.
-->
<script setup lang="ts" generic="T extends IUser">
import type {User as IUser} from '@/client/generated'
import BaseButton from '@/components/base/BaseButton.vue'
import {getDisplayName} from '@/helpers/user'

withDefaults(defineProps<{
	assignees: T[],
	disabled?: boolean,
	canRemove?: boolean,
}>(), {
	canRemove: false,
})

defineEmits<{
	remove: [user: T],
}>()
</script>

<template>
	<div class="assignees-list">
		<span
			v-for="user in assignees"
			:key="user.id"
			class="assignee"
		>
			<span class="assignee-name">{{ getDisplayName(user) }}</span>
			<BaseButton
				v-if="canRemove && !disabled"
				class="remove-assignee"
				:aria-label="$t('task.detail.removeAssignee', {user: getDisplayName(user)})"
				@click="$emit('remove', user)"
			/>
		</span>
	</div>
</template>

<style scoped lang="scss">
.assignees-list {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: .1rem .6rem;

	&:empty {
		display: none;
	}
}

.assignee {
	display: inline-flex;
	align-items: center;
	gap: .3rem;
	color: var(--wow-white);
}

.assignee-name {
	overflow-wrap: anywhere;
}

.remove-assignee {
	flex: 0 0 auto;
	inline-size: wow-px(13);
	block-size: wow-px(13);
	background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/ui/close-down.png');
	}

	@at-root .no-wow-assets &::before {
		content: '×';
		color: var(--wow-red);
	}
}
</style>
