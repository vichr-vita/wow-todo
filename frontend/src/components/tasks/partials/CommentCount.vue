<!-- A quest's comment count in lists and tooltips: the gossip speech bubble and the number, gold while unread. -->
<template>
	<span
		v-if="task.comment_count && task.comment_count > 0"
		v-tooltip="tooltip"
		class="comment-count"
		:class="{'is-unread': task.is_unread}"
		role="img"
		:aria-label="tooltip"
	>
		<img
			class="comment-count-icon"
			:src="'/wow/textures/gossipframe/gossipgossipicon.png'"
			alt=""
		>
		<span class="comment-count-badge">{{ task.comment_count }}</span>
		<span
			v-if="task.is_unread"
			class="unread-indicator"
		/>
	</span>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'

import type {Task as ITask} from '@/client/generated'

const props = defineProps<{
	task: ITask
}>()

const {t} = useI18n({useScope: 'global'})

const tooltip = computed(() => t('task.attributes.comment', props.task.comment_count ?? 0))
</script>

<style scoped lang="scss">
.comment-count {
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	font-size: 0.875rem;
	color: var(--text-muted);

	.comment-count-icon {
		inline-size: 1em;
		block-size: 1em;
	}

	.comment-count-badge {
		font-size: 0.75rem;
		line-height: 1;
	}

	&.is-unread {
		color: var(--wow-gold);

		.unread-indicator {
			display: inline-block;
			inline-size: 0.375rem;
			block-size: 0.375rem;
			background-color: var(--wow-gold);
			border-radius: 50%;
			margin-inline-start: 0.125rem;
		}
	}
}
</style>
