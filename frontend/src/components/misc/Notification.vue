<template>
	<Teleport :to="teleportTarget">
		<Notifications
			position="top center"
			:max="3"
			:ignore-duplicates="true"
			:width="isMobile ? '100%' : 560"
			:speed="0"
			animation-type="css"
			animation-name="wow-system-text"
			class="global-notification"
			role="status"
			aria-live="polite"
			@start="showLine"
			@destroy="removeLine"
		>
			<template #body="{ item, close }">
				<!-- FIXME: overlay whole notification with button and add event listener on that button instead -->
				<div
					class="vue-notification-template vue-notification"
					:class="[
						item.type,
					]"
					@click="close()"
					@mouseenter="actionTimers.get(item.id)?.hold('hover')"
					@mouseleave="actionTimers.get(item.id)?.release('hover')"
					@focusin="actionTimers.get(item.id)?.hold('focus')"
					@focusout="releaseFocusHold(item, $event)"
				>
					<div
						v-if="item.title"
						class="notification-title is-sr-only"
					>
						<Icon
							:icon="item.type === 'error' ? 'exclamation-circle' : 'check'"
							class="notification-icon mie-1"
						/>
						{{ item.title }}
					</div>
					<div class="notification-content">
						<template v-if="Array.isArray(item.text)">
							<template
								v-for="(t, k) in item.text"
								:key="k"
							>
								{{ t }}<br>
							</template>
						</template>
						<template v-else>
							{{ item.text }}
						</template>
						<span v-if="item.duplicates > 0">
							(x{{ item.duplicates + 1 }})
						</span>
						<button
							v-for="(action, i) in item.data?.actions ?? []"
							:key="'action_' + i"
							type="button"
							class="notification-action"
							data-sound="click"
							@click="action.callback"
						>
							[{{ action.title }}]
						</button>
					</div>
				</div>
			</template>
		</Notifications>
	</Teleport>
</template>

<script lang="ts" setup>
import {nextTick, onBeforeUnmount, onMounted, ref} from 'vue'
import {notify, type NotificationItem} from '@kyvg/vue3-notification'
import {useIsMobile} from '@/composables/useIsMobile'

import {ACTION_TOAST_DURATION, type ToastData} from '@/message'
import {pausableTimeout} from '@/message/pausableTimeout'
import {captureFocus} from '@/composables/useFocusAfterRemoval'

const isMobile = useIsMobile()

const teleportTarget = ref<string | HTMLElement>('body')
let observer: MutationObserver | null = null

function syncTeleportTarget() {
	const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog.modal-dialog[open]')
	teleportTarget.value = dialogs.item(dialogs.length - 1) ?? 'body'
}

const actionTimers = new Map<NotificationItem['id'], ReturnType<typeof pausableTimeout>>()

function toastData(item: NotificationItem) {
	return item.data as Partial<ToastData> | undefined
}

function hasActions(item: NotificationItem) {
	return (toastData(item)?.actions?.length ?? 0) > 0
}

function toastElement(item: NotificationItem) {
	return document.querySelector<HTMLElement>(`.vue-notification-wrapper[data-id="${item.id}"]`)
}

async function startActionTimer(item: NotificationItem) {
	if (!hasActions(item)) {
		return
	}
	actionTimers.set(item.id, pausableTimeout(ACTION_TOAST_DURATION, () => notify.close(item.id)))
	if (!toastData(item)?.takeFocus) {
		return
	}
	await nextTick()
	const moveFocus = captureFocus()
	requestAnimationFrame(() => {
		void moveFocus(() => toastElement(item)?.querySelector<HTMLElement>('button'))
	})
}

function stopActionTimer(item: NotificationItem) {
	actionTimers.get(item.id)?.cancel()
	actionTimers.delete(item.id)
	if (toastElement(item)?.contains(document.activeElement)) {
		document.getElementById('main-content')?.focus({preventScroll: true})
	}
}

// Like the game's error and system text, one line prints in the band between the header
// and the frames and fades out once. A newer line replaces it at once, so a stack never
// grows over a frame's title bar.
const shownIds = new Set<NotificationItem['id']>()

function placeBelowHeader() {
	const header = document.querySelector('.navbar')
	if (header) {
		document.documentElement.style.setProperty('--wow-system-text-top', `${header.getBoundingClientRect().bottom}px`)
	} else {
		document.documentElement.style.removeProperty('--wow-system-text-top')
	}
}

function showLine(item: NotificationItem) {
	placeBelowHeader()
	for (const id of shownIds) {
		document.querySelector(`.vue-notification-wrapper[data-id="${id}"]`)?.classList.add('is-replaced')
		notify.close(id)
	}
	shownIds.add(item.id)
	void startActionTimer(item)
}

function removeLine(item: NotificationItem) {
	shownIds.delete(item.id)
	stopActionTimer(item)
}

function releaseFocusHold(item: NotificationItem, event: FocusEvent) {
	const toast = event.currentTarget as HTMLElement
	if (!toast.contains(event.relatedTarget as Node | null)) {
		actionTimers.get(item.id)?.release('focus')
	}
}

onMounted(() => {
	syncTeleportTarget()
	observer = new MutationObserver(syncTeleportTarget)
	observer.observe(document.body, {
		attributes: true,
		attributeFilter: ['open'],
		childList: true,
		subtree: true,
	})
})

onBeforeUnmount(() => {
	observer?.disconnect()
	observer = null
})
</script>

<style lang="scss" scoped>
// Feedback prints the way the game prints quest progress and errors: plain outlined text
// with no box, yellow for system messages and red for errors, in the strip of empty
// background between the header and the frames (see placeBelowHeader).
.global-notification {
	inset-block-start: var(--wow-system-text-top, 4.75rem) !important;
	pointer-events: none;
}

// The line's own strip is black like the header above it: at the top of the page it is
// the empty band itself, and on a scrolled page it reads as the header's lower edge, so
// the text never prints over a quest row.
.global-notification :deep(.vue-notification-wrapper) {
	overflow: visible;
	background: #000000;
}

// A line fades out once when its time is up; a line replaced by a newer one goes at once.
.global-notification :deep(.wow-system-text-leave-active) {
	transition: opacity .8s ease-in !important;
}

.global-notification :deep(.wow-system-text-leave-to) {
	opacity: 0;
}

.global-notification :deep(.is-replaced) {
	display: none;
}

// The type classes repeat in the selector to outrank the library's fills.
.vue-notification {
	z-index: 9999;
	margin: 0 .75rem;
	padding: 0;
	border: 0;
	background: none;
	font-family: $wow-font;
	font-size: 1.05rem;
	line-height: 1.3;
	text-align: center;
	pointer-events: auto;
	cursor: default;

	&.success,
	&.error,
	&.warn {
		border: 0;
		background: none;
	}

	.notification-content {
		color: #ffff00;
		// The heavy outline of the game's on-screen text keeps it readable over any frame.
		text-shadow:
			1px 1px 0 #000000,
			-1px -1px 0 #000000,
			1px -1px 0 #000000,
			-1px 1px 0 #000000,
			0 0 4px #000000,
			0 0 8px #000000;
	}

	// Classic feedback text carries no icons; the colour says what happened.
	.notification-icon {
		display: none;
	}

	&.error .notification-content {
		color: #ff2020;
	}

	&.warn .notification-content {
		color: #ff8040;
	}

	// Smaller on a phone, so a message with a quest name still fits the band in one line.
	@media screen and (max-width: $tablet) {
		font-size: .9rem;
	}
}

// An action prints like a chat hyperlink: white text in square brackets.
.notification-action {
	margin-inline-start: .35em;
	padding: 0;
	border: 0;
	background: none;
	color: var(--wow-white);
	font: inherit;
	text-shadow: inherit;
	cursor: pointer;

	&:hover,
	&:focus-visible {
		color: #71d5ff;
	}
}
</style>
