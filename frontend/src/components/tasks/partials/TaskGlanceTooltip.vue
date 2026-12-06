<template>
	<span
		ref="triggerRef"
		class="task-glance-trigger"
		@mouseenter="handleMouseEnter"
		@mouseleave="handleMouseLeave"
		@mousedown="handleMouseDown"
		@focusin="handleFocusIn"
		@focusout="handleFocusOut"
	>
		<slot />
	</span>

	<Teleport :to="teleportTarget">
		<CustomTransition name="fade">
			<div
				v-if="showTooltip"
				:id="tooltipId"
				ref="tooltipRef"
				class="task-glance-tooltip"
				role="tooltip"
			>
				<!-- A GameTooltip: the name in its difficulty colour, tags as (Tag) lines, gold labels with white values. -->
				<div class="task-glance-content">
					<p
						class="task-title"
						:class="difficultyClass(task.priority, task.done)"
					>
						{{ task.title }}
					</p>
					<p
						v-if="tagLine"
						class="task-glance-tags"
					>
						{{ tagLine }}
					</p>

					<p
						v-if="descriptionPreview"
						class="task-glance-description"
					>
						{{ descriptionPreview }}
					</p>

					<ChecklistSummary
						:task="task"
						class="task-glance-checklist-summary"
					/>

					<p
						v-if="parseDateOrNull(task.due_date)"
						class="task-glance-due"
					>
						<span class="task-glance-label">{{ $t('task.attributes.dueDate') }}:</span>
						{{ formatDisplayDate(task.due_date) }}
					</p>

					<div class="task-glance-meta">
						<div class="task-glance-created">
							<i18n-t
								keypath="task.detail.created"
								scope="global"
							>
								<span>{{ formatDisplayDate(task.created) }}</span>
								{{ getDisplayName(task.created_by) }}
							</i18n-t>
						</div>
						<div
							v-if="wasUpdated"
							class="task-glance-updated"
						>
							<i18n-t
								keypath="task.detail.updated"
								scope="global"
							>
								<span>{{ formatDisplayDate(task.updated) }}</span>
							</i18n-t>
						</div>
					</div>
				</div>
			</div>
		</CustomTransition>
	</Teleport>
</template>

<script lang="ts">
// Shared across instances so scanning a list skips the delay once one tooltip was open.
let lastHiddenAt = 0
</script>

<script setup lang="ts">
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import {ref, computed, onUnmounted, nextTick, useId} from 'vue'
import {computePosition, flip, offset, shift} from '@floating-ui/dom'
import {useMediaQuery} from '@vueuse/core'

import type {Task as ITask} from '@/client/generated'
import {difficultyClass} from '@/helpers/wowDifficulty'
import {formatDisplayDate} from '@/helpers/time/formatDate'
import {getDisplayName} from '@/helpers/user'
import {isEditorContentEmpty} from '@/helpers/editorContentEmpty'
import {getTopLayerContainer} from '@/helpers/getTopLayerContainer'

import ChecklistSummary from '@/components/tasks/partials/ChecklistSummary.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'

const props = defineProps<{
	task: ITask
}>()

const HOVER_DELAY = 1000 // 1 second
const WARM_WINDOW = 300
const MAX_DESCRIPTION_LENGTH = 150

// Taps on touch devices emulate mouseenter, which would show the tooltip unexpectedly.
const canHover = useMediaQuery('(hover: hover) and (pointer: fine)')

const triggerRef = ref<HTMLElement | null>(null)
const tooltipRef = ref<HTMLElement | null>(null)
const showTooltip = ref(false)
const tooltipId = useId()
const teleportTarget = ref<HTMLElement | string>('body')
let hoverTimeout: ReturnType<typeof setTimeout> | null = null
// The trigger span is not focusable itself, so aria-describedby has to go on whatever child took focus.
let describedElement: HTMLElement | null = null


// The server sets updated to created on creation, so equal values mean the task was never changed.
const wasUpdated = computed(() => +new Date(props.task.created ?? 0) !== +new Date(props.task.updated ?? 0))

// Tags print like the quest log's: "(Escort) (Group)".
const tagLine = computed(() => (props.task.labels ?? []).map(label => `(${label.title})`).join(' '))

// The opening of the quest text in whole sentences, about MAX_DESCRIPTION_LENGTH characters
// and at least the first sentence, so the tooltip never cuts a word off.
const descriptionPreview = computed(() => {
	if (isEditorContentEmpty((props.task.description ?? ''))) {
		return ''
	}

	const doc = new DOMParser().parseFromString(props.task.description ?? '', 'text/html')
	const plainText = (doc.body.textContent || '').trim()
	const sentences = plainText.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [plainText]

	let preview = ''
	for (const sentence of sentences) {
		if (preview !== '' && preview.length + sentence.length > MAX_DESCRIPTION_LENGTH) {
			break
		}
		preview += sentence
	}
	return preview.trim()
})

async function updatePosition() {
	if (!triggerRef.value || !tooltipRef.value) {
		return
	}

	await nextTick()

	// Hovered, it opens below and right of the pointer like the game's cursor tooltip, so it
	// leaves the frame title and the row itself in view. Focused, it sits above the trigger.
	const pointer = pointerAt
	const reference = pointer
		? {getBoundingClientRect: () => new DOMRect(pointer.x, pointer.y, 0, 0)}
		: triggerRef.value
	const {x, y} = await computePosition(reference, tooltipRef.value, {
		strategy: 'absolute',
		placement: pointer ? 'bottom-start' : 'top',
		middleware: [
			offset(8),
			flip({
				fallbackPlacements: ['bottom', 'top-start', 'top-end', 'bottom-start', 'bottom-end'],
				padding: 8,
			}),
			shift({padding: 8}),
		],
	})

	// Set position directly on the element
	if (tooltipRef.value) {
		tooltipRef.value.style.left = `${x}px`
		tooltipRef.value.style.top = `${y}px`
	}
}

function scheduleShow() {
	if (hoverTimeout) {
		clearTimeout(hoverTimeout)
	}

	const isWarm = Date.now() - lastHiddenAt < WARM_WINDOW
	hoverTimeout = setTimeout(async () => {
		hoverTimeout = null
		teleportTarget.value = getTopLayerContainer(triggerRef.value)
		showTooltip.value = true
		document.addEventListener('keydown', handleKeydown)
		describedElement?.setAttribute('aria-describedby', tooltipId)

		await nextTick()
		await updatePosition()
	}, isWarm ? 0 : HOVER_DELAY)
}

function hide() {
	if (hoverTimeout) {
		clearTimeout(hoverTimeout)
		hoverTimeout = null
	}

	if (showTooltip.value) {
		lastHiddenAt = Date.now()
	}

	showTooltip.value = false
	document.removeEventListener('keydown', handleKeydown)
	describedElement?.removeAttribute('aria-describedby')
	describedElement = null
}

function handleKeydown(event: KeyboardEvent) {
	if (event.key !== 'Escape' || !showTooltip.value) {
		return
	}

	// Swallow only the Escape that dismissed the tooltip; preventDefault keeps a native <dialog> open.
	event.stopPropagation()
	event.preventDefault()
	hide()
}

let pointerAt: {x: number, y: number} | null = null

function handleMouseEnter(event: MouseEvent) {
	if (!canHover.value) {
		return
	}

	pointerAt = {x: event.clientX + 12, y: event.clientY + 12}
	scheduleShow()
}

// A click selects the quest and closes the tooltip; the focus that click gives the
// row must not open it again until the pointer leaves.
let clicked = false

function handleMouseDown() {
	clicked = true
	hide()
}

function handleMouseLeave() {
	clicked = false
	hide()
}

function handleFocusIn(event: FocusEvent) {
	if (clicked) {
		return
	}
	pointerAt = null
	describedElement = event.target as HTMLElement
	scheduleShow()
}

function handleFocusOut() {
	hide()
}

onUnmounted(hide)
</script>

<style lang="scss" scoped>
.task-glance-trigger {
	display: inline;
}

.task-glance-tooltip {
	position: absolute;
	inset-block-start: 0;
	inset-inline-start: 0;
	z-index: 9999;
	max-inline-size: 22rem;
	@include wow-tooltip;
	pointer-events: none;
}

.task-glance-content {
	display: flex;
	flex-direction: column;
	gap: .15rem;
	padding: wow-px(4) wow-px(6);
	font-family: $wow-font;
	font-size: .85rem;
	line-height: 1.3;
	color: var(--wow-white);
	text-shadow: 1px 1px 0 #000000;
	text-align: start;
}

// The first line is the larger GameTooltip header; an unset difficulty keeps the quest gold.
.task-title {
	font-size: 1rem;
	color: var(--wow-gold);
	overflow-wrap: anywhere;

	&.wow-difficulty-trivial { color: var(--wow-difficulty-trivial); }
	&.wow-difficulty-standard { color: var(--wow-difficulty-standard); }
	&.wow-difficulty-difficult { color: var(--wow-difficulty-difficult); }
	&.wow-difficulty-verydifficult { color: var(--wow-difficulty-verydifficult); }
	&.wow-difficulty-impossible { color: var(--wow-difficulty-impossible); }
}

// Flavour text: the yellow of an item's quoted description.
.task-glance-description {
	color: var(--wow-gold);
	overflow-wrap: anywhere;
	white-space: pre-wrap;
}

.task-glance-checklist-summary {
	color: var(--wow-white);
}

.task-glance-label {
	color: var(--wow-gold);
}

.task-glance-meta {
	display: flex;
	flex-direction: column;
	font-size: .75rem;
	color: var(--wow-gray);
}
</style>
