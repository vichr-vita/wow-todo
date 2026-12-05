<!-- eslint-disable vue/no-v-html -->
<template>
	<article class="quest-detail wow-parchment">
		<h2 class="quest-detail__title">
			{{ task.title }}
		</h2>

		<p
			v-if="checklist.total > 0"
			class="quest-detail__progress"
		>
			{{ $t('task.checklistTotal', {...checklist}) }}
		</p>

		<h3 class="quest-detail__heading">
			{{ $t('task.attributes.description') }}
		</h3>
		<div
			v-if="description !== ''"
			class="quest-detail__text content"
			v-html="description"
		/>
		<p
			v-else
			class="quest-detail__text"
		>
			{{ $t('project.list.noDescription') }}
		</p>

		<template v-if="details.length > 0">
			<h3 class="quest-detail__heading">
				{{ $t('project.list.details') }}
			</h3>
			<ul class="quest-detail__items">
				<li
					v-for="detail in details"
					:key="detail.label"
					class="quest-item"
				>
					<img
						class="quest-item__icon"
						:src="`/wow/textures/icons/${detail.icon}.png`"
						alt=""
					>
					<span class="quest-item__name">
						<span class="quest-item__label">{{ detail.label }}</span>
						<span
							class="quest-item__value"
							:class="detail.valueClass"
						>{{ detail.value }}</span>
					</span>
				</li>
			</ul>
		</template>
	</article>
</template>

<script setup lang="ts">
// The right page of the quest log: the selected quest printed on parchment, with its
// attributes shown as the item buttons of the game's reward list.
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'

import type {Task as ITask} from '@/client/generated'
import {PRIORITIES} from '@/constants/priorities'
import {getChecklistStatistics} from '@/helpers/checklistFromText'
import {isEditorContentEmpty} from '@/helpers/editorContentEmpty'
import {sanitizeProjectDescription} from '@/helpers/sanitizeProjectDescription'
import {difficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {dateIsValid, formatDisplayDate} from '@/helpers/time/formatDate'
import {getDisplayName} from '@/helpers/user'

const props = defineProps<{
	task: ITask,
}>()

const {t} = useI18n({useScope: 'global'})

const checklist = computed(() => getChecklistStatistics(props.task.description ?? ''))
const description = computed(() => isEditorContentEmpty(props.task.description ?? '')
	? ''
	: sanitizeProjectDescription(props.task.description ?? ''))

interface QuestDetail {
	icon: string,
	label: string,
	value: string,
	valueClass?: string,
}

const details = computed(() => {
	const task = props.task
	const list: QuestDetail[] = []

	if ((task.priority ?? PRIORITIES.UNSET) !== PRIORITIES.UNSET) {
		list.push({
			icon: 'ability_warrior_challange',
			label: t('task.attributes.priority'),
			value: t(difficultyLabelKey(task.priority)),
			valueClass: difficultyClass(task.priority),
		})
	}
	if (dateIsValid(task.due_date) && +new Date(task.due_date ?? 0) > 0) {
		list.push({
			icon: 'inv_misc_pocketwatch_01',
			label: t('task.attributes.dueDate'),
			value: formatDisplayDate(task.due_date),
		})
	}
	if ((task.assignees?.length ?? 0) > 0) {
		list.push({
			icon: 'inv_misc_grouplooking',
			label: t('task.attributes.assignees'),
			value: (task.assignees ?? []).map(user => getDisplayName(user)).join(', '),
		})
	}
	if ((task.labels?.length ?? 0) > 0) {
		list.push({
			icon: 'inv_misc_note_02',
			label: t('task.attributes.labels'),
			value: (task.labels ?? []).map(label => label.title).join(', '),
		})
	}
	if ((task.percent_done ?? 0) > 0) {
		list.push({
			icon: 'inv_misc_gear_01',
			label: t('task.attributes.percentDone'),
			value: `${Math.round((task.percent_done ?? 0) * 100)}%`,
		})
	}
	if ((task.attachments?.length ?? 0) > 0) {
		list.push({
			icon: 'inv_misc_bag_08',
			label: t('task.attributes.attachment', task.attachments?.length ?? 0).replace(/^\d+\s*/, ''),
			value: String(task.attachments?.length ?? 0),
		})
	}
	return list
})
</script>

<style lang="scss" scoped>
.quest-detail {
	font-family: $wow-font;
	line-height: 1.3;
}

.quest-detail__title {
	margin: 0 0 .35em;
	font-family: $wow-font-quest;
	font-size: 1.5em;
	line-height: 1.1;
	color: #000000;
}

.quest-detail__heading {
	margin: .9em 0 .25em;
	font-family: $wow-font-quest;
	font-size: 1.5em;
	line-height: 1.1;
	color: #000000;
}

.quest-detail__progress,
.quest-detail__text {
	margin: 0;
	color: var(--wow-ink);
}

.quest-detail__text.content {
	font-size: 1em;

	:deep(p) {
		margin-block-end: .7em;
	}

	:deep(h1),
	:deep(h2),
	:deep(h3),
	:deep(h4) {
		font-family: $wow-font-quest;
		font-size: 1.25em;
		color: #000000;
		margin-block: .6em .3em;
	}

	// Checklist items read as quest objectives: a dash, and grey once done.
	:deep(ul[data-type='taskList']) {
		list-style: none;
		margin: 0 0 .7em;
		padding: 0;

		li {
			display: flex;
			gap: .35em;

			&::before {
				content: '-';
			}

			> label {
				display: none;
			}

			p {
				margin: 0;
			}
		}

		li[data-checked='true'] {
			color: rgba(60, 36, 10, .6);
		}
	}
}

.quest-detail__items {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: .4em .5em;
	margin: .35em 0 0;
	padding: 0;
	list-style: none;
}

// The reward button: a square icon with the dark name plate beside it.
.quest-item {
	display: flex;
	align-items: stretch;
	min-block-size: wow-px(39);
}

.quest-item__icon {
	flex: 0 0 auto;
	inline-size: wow-px(39);
	block-size: wow-px(39);
	border: 1px solid #000000;
	box-shadow: 0 0 0 1px rgba(107, 100, 87, .9);
}

.quest-item__name {
	flex: 1 1 auto;
	min-inline-size: 0;
	display: flex;
	flex-direction: column;
	justify-content: center;
	padding: 0 wow-px(6) 0 wow-px(8);
	border-style: solid;
	border-color: transparent;
	border-width: wow-px(4);
	border-image: url('#{$wow-textures}/ui/item-name-frame.png') 6 fill stretch;
	font-size: .85em;
	line-height: 1.15;
	text-shadow: 1px 1px 0 #000000;

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		background: rgba(0, 0, 0, .7);
	}
}

.quest-item__label {
	color: var(--wow-gold);
}

.quest-item__value {
	color: var(--wow-white);
	overflow-wrap: anywhere;
}

// The difficulty classes are global; restate them here so the parchment ink does not win.
.quest-item__value.wow-difficulty-trivial { color: var(--wow-difficulty-trivial); }
.quest-item__value.wow-difficulty-standard { color: var(--wow-difficulty-standard); }
.quest-item__value.wow-difficulty-difficult { color: var(--wow-difficulty-difficult); }
.quest-item__value.wow-difficulty-verydifficult { color: var(--wow-difficulty-verydifficult); }
.quest-item__value.wow-difficulty-impossible { color: var(--wow-difficulty-impossible); }
</style>
