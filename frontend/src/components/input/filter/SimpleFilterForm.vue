<script setup lang="ts">
import {computed, ref, useId, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {isDateMath, isSimpleUsername, type SimpleFilter} from '@/helpers/simpleFilter'
import type {Priority} from '@/constants/priorities'
import {formatDate} from '@/helpers/time/formatDate'
import {createDateFromString} from '@/helpers/time/createDateFromString'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import DatepickerWithRange from '@/components/date/DatepickerWithRange.vue'
import PrioritySelect from '@/components/tasks/partials/PrioritySelect.vue'
import EditLabels from '@/components/tasks/partials/EditLabels.vue'
import EditAssignees from '@/components/tasks/partials/EditAssignees.vue'
import ProjectSearch from '@/components/tasks/partials/ProjectSearch.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import {useLabels} from '@/composables/useLabels'
import {useProjects} from '@/composables/useProjects'
import {normalizeProject} from '@/client/queries/projects'
import type {User} from '@/client/generated'

const props = defineProps<{
	projectId?: number
	// The view's own filter already settles whether completed quests show, so the check button would contradict it.
	doneFixedByView?: boolean
}>()
const model = defineModel<SimpleFilter>({required: true})
const {t} = useI18n({useScope: 'global'})
const id = useId()

function update(patch: Partial<SimpleFilter>) {
	model.value = {
		...model.value,
		...patch,
	}
}

const dates = ref<{
	dateFrom: Date | string | null
	dateTo: Date | string | null
}>({
	dateFrom: null,
	dateTo: null,
})
// `before` keeps the picker's From locally, so unticking overdue restores the range.
watch(() => model.value.due, due => {
	const from = serializeDate(dates.value.dateFrom)
	const to = serializeDate(dates.value.dateTo)
	if (due.kind === 'between' ? from === due.from && to === due.to
		: due.kind === 'before' ? to === due.to || (due.to === 'now' && !to)
			: !from && !to) {
		return
	}
	dates.value = {
		dateFrom: due.kind === 'between' ? toPickerDate(due.from) : null,
		dateTo: due.kind === 'any' || due.to === 'now' ? null : toPickerDate(due.to),
	}
}, {immediate: true})

// The picker shows strings verbatim and Dates as UTC ISO; this is the format it writes itself.
function toPickerDate(value: string | undefined): string | null {
	if (!value) {
		return null
	}
	return isDateMath(value) ? value : formatDate(value, 'YYYY-MM-DD HH:mm')
}

function serializeDate(value: Date | string | null): string {
	if (!value) {
		return ''
	}
	if (typeof value === 'string' && isDateMath(value)) {
		return value
	}
	const date = createDateFromString(value)
	return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

function setDates(value: typeof dates.value) {
	dates.value = value
	const from = serializeDate(value.dateFrom)
	const to = serializeDate(value.dateTo)
	const includeOverdue = model.value.due.kind === 'before'
	if (!value.dateFrom && !value.dateTo) {
		update({due: includeOverdue ? {kind: 'before', to: 'now'} : {kind: 'any'}})
	} else if (includeOverdue && to) {
		update({due: {kind: 'before', to}})
	} else if (!includeOverdue && from && to) {
		update({due: {kind: 'between', from, to}})
	}
}

function setOverdue(includeOverdue: boolean) {
	const from = serializeDate(dates.value.dateFrom)
	const to = serializeDate(dates.value.dateTo)
	if (includeOverdue) {
		update({due: {kind: 'before', to: to || 'now'}})
	} else {
		update({due: to && to !== 'now' ? {kind: 'between', from: from || 'now', to} : {kind: 'any'}})
	}
}

// The overdue query ignores From, so don't show one.
const untilText = computed(() => {
	const {due} = model.value
	return due.kind === 'before' && due.to !== 'now'
		? t('filters.simple.until', {date: toPickerDate(due.to)})
		: null
})

const {getLabelById} = useLabels()
const labels = computed(() => model.value.labelIds.map(id => getLabelById(id) ?? {
	id,
	title: t('filters.simple.unknownLabel', {id}),
}))

// The query only stores usernames; negative ids keep them distinct without colliding with real users.
const assignees = computed(() => model.value.assignees.map((username, index) => ({
	id: -(index + 1),
	username,
})))

function isSelectableAssignee(user: User) {
	return user.username !== undefined && isSimpleUsername(user.username) && !model.value.assignees.includes(user.username)
}

const projectList = useProjects()
const projects = computed(() => model.value.projectIds.map(id => projectList.projects[id] ?? normalizeProject({
	id,
	title: t('filters.simple.unknownProject', {id}),
})))

const priority = computed({
	get: () => model.value.minPriority ?? 0,
	set: (value: number) => update({minPriority: value === 0 ? null : value as Priority}),
})
</script>

<template>
	<!-- Option rows as in the Guild Control frame, a gold label beside each control: the
	 search, deadline and difficulty on the left, the tags, party members and zones on the
	 right, and the check buttons under both. The columns stack when the box is narrow. -->
	<div class="simple-filter-form">
		<div class="simple-filter-form__column wow-option-rows">
			<slot name="search" />
			<div
				:id="`${id}-due`"
				class="wow-option-label"
			>
				{{ t('task.attributes.dueDate') }}
			</div>
			<div
				class="due-date"
				role="group"
				:aria-labelledby="`${id}-due`"
			>
				<DatepickerWithRange
					:model-value="dates"
					@update:modelValue="setDates"
				>
					<template #trigger="{toggle, buttonText}">
						<BaseButton
							class="due-dropdown"
							data-sound="click"
							@click.prevent="toggle()"
						>
							<span class="due-dropdown__text">{{ untilText ?? buttonText }}</span>
							<span
								class="wow-menu-button"
								aria-hidden="true"
							/>
						</BaseButton>
					</template>
				</DatepickerWithRange>
				<BaseButton
					v-if="dates.dateFrom || dates.dateTo"
					v-tooltip="t('input.datepicker.clear')"
					class="clear-due-date"
					:aria-label="t('input.datepicker.clear')"
					@click="setDates({dateFrom: null, dateTo: null})"
				/>
			</div>
			<div
				:id="`${id}-priority`"
				class="wow-option-label"
			>
				{{ t('filters.simple.minPriority') }}
			</div>
			<div
				role="group"
				:aria-labelledby="`${id}-priority`"
			>
				<PrioritySelect v-model="priority" />
			</div>
		</div>
		<div class="simple-filter-form__column wow-option-rows">
			<div
				:id="`${id}-labels`"
				class="wow-option-label"
			>
				{{ t('task.attributes.labels') }}
			</div>
			<div
				role="group"
				:aria-labelledby="`${id}-labels`"
			>
				<EditLabels
					class="filter-labels"
					:model-value="labels"
					:creatable="false"
					:placeholder="t('filters.simple.labelPlaceholder')"
					:aria-label="t('task.attributes.labels')"
					@update:modelValue="update({labelIds: $event.map(label => label.id!)})"
				/>
			</div>
			<div
				:id="`${id}-assignees`"
				class="wow-option-label"
			>
				{{ t('task.attributes.assignees') }}
			</div>
			<div
				role="group"
				:aria-labelledby="`${id}-assignees`"
			>
				<EditAssignees
					:model-value="assignees"
					:project-id="props.projectId"
					:filter="isSelectableAssignee"
					:placeholder="t('filters.simple.assigneePlaceholder')"
					:aria-label="t('task.attributes.assignees')"
					@update:modelValue="update({assignees: ($event ?? []).map(user => user.username!)})"
				/>
			</div>
			<template v-if="!props.projectId">
				<div
					:id="`${id}-projects`"
					class="wow-option-label"
				>
					{{ t('project.projects') }}
				</div>
				<div
					role="group"
					:aria-labelledby="`${id}-projects`"
				>
					<ProjectSearch
						multiple
						:model-value="projects"
						:placeholder="t('filters.simple.projectPlaceholder')"
						:aria-label="t('project.projects')"
						@update:modelValue="update({projectIds: $event.map(project => project.id)})"
					/>
				</div>
			</template>
		</div>
		<div class="simple-filter-form__checks wow-check-grid">
			<FancyCheckbox
				v-if="!doneFixedByView"
				:model-value="model.showDone"
				@update:modelValue="update({showDone: $event})"
			>
				{{ t('filters.simple.showDone') }}
			</FancyCheckbox>
			<FancyCheckbox
				:model-value="model.due.kind === 'before'"
				@update:modelValue="setOverdue"
			>
				{{ t('task.show.overdue') }}
			</FancyCheckbox>
		</div>
	</div>
</template>

<style lang="scss" scoped>
.simple-filter-form {
	display: grid;
	grid-template-columns: minmax(0, 1fr);
	gap: wow-px(6) wow-px(24);
}

.simple-filter-form__checks {
	margin-block-start: wow-px(4);
}

// The box around this form is the size container (FilterEditor.vue).
@container filter-options (min-width: 42rem) {
	.simple-filter-form {
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
	}

	.simple-filter-form__checks {
		grid-column: 1 / -1;
	}
}

.due-date {
	display: flex;
	align-items: center;
	gap: wow-px(4);
}

// The range reads like a UIDropDownMenu: the dark box with the value and the round
// gold arrow button at its end.
.due-dropdown {
	display: inline-flex;
	align-items: center;
	gap: wow-px(6);
	box-sizing: border-box;
	max-inline-size: 100%;
	min-block-size: wow-px(32);
	padding: wow-px(2) wow-px(2) wow-px(2) wow-px(10);
	border: wow-px(4) solid transparent;
	line-height: 1.25;
	border-image: url('#{$wow-textures}/ui/dropdown.png') 6 fill stretch;
	color: var(--wow-white);
	text-shadow: 1px 1px 0 #000000;

	&:hover .wow-menu-button,
	&:focus-visible .wow-menu-button {
		filter: brightness(1.25);
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}

.due-dropdown__text {
	min-inline-size: 0;
	overflow-wrap: anywhere;
}

// EditLabels' tighter padding suits the task detail; match the other filter inputs here.
.filter-labels {
	:deep(.input-wrapper) {
		padding: 0 !important;
	}

	:deep(input.input) {
		padding: $control-padding-vertical $control-padding-horizontal;
	}
}

// The small red cancel button of Classic frames.
.clear-due-date {
	flex: 0 0 auto;
	inline-size: wow-px(20);
	block-size: wow-px(20);
	background: url('#{$wow-textures}/buttons/cancelbutton-up.png') center / 100% 100% no-repeat;

	&:hover,
	&:focus-visible {
		background-image: url('#{$wow-textures}/buttons/cancelbutton-highlight.png'), url('#{$wow-textures}/buttons/cancelbutton-up.png');
	}

	&:active {
		background-image: url('#{$wow-textures}/buttons/cancelbutton-down.png');
	}
}
</style>
