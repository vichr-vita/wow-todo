<template>
	<div class="notifications">
		<slot
			name="trigger"
			toggle-open="() => showNotifications = !showNotifications"
			:has-unread-notifications="unreadNotifications > 0"
		>
			<BaseButton
				ref="trigger"
				v-tooltip="$t('notification.title')"
				class="trigger-button"
				:aria-expanded="showNotifications"
				:data-sound="showNotifications ? 'window-close' : 'window-open'"
				@click.stop="showNotifications = !showNotifications"
			>
				<span class="is-sr-only">{{ $t('notification.title') }}</span>
				<span
					v-if="unreadNotifications > 0"
					class="unread-indicator"
				/>
				<Icon icon="bell" />
			</BaseButton>
		</slot>

		<CustomTransition name="fade">
			<div
				v-if="showNotifications"
				ref="popup"
				class="notifications-list"
				data-escape-popup
			>
				<QuestLogFrame
					:title="$t('notification.inbox')"
					portrait="/wow/textures/mailframe/mail-icon.png"
					emit-close
					class="mail-frame"
					@close="showNotifications = false"
				>
					<template #controls>
						<span
							v-if="!inbox.isPending.value"
							class="unread-count"
						>
							{{ $t('notification.unreadCount', {count: unreadNotifications}) }}
						</span>
						<BaseButton
							v-tooltip="$t('notification.subscribeFeed')"
							class="action-link"
							:to="{name: 'user.settings.feeds'}"
							@click="showNotifications = false"
						>
							{{ $t('notification.feed') }}
						</BaseButton>
					</template>
					<WowScrollArea class="letters">
						<!-- Until the first fetch answers, an empty list would claim there is no mail. -->
						<p
							v-if="inbox.isPending.value"
							class="checking"
						>
							{{ $t('notification.checking') }}
						</p>
						<div
							v-for="n in notifications"
							:key="n.id"
							class="single-notification"
							:class="{'is-clickable': n.route}"
							@click="to(n)"
						>
							<div
								class="read-indicator"
								:class="{'read': n.read}"
							>
								<span class="is-sr-only">{{ n.read ? $t('notification.read') : $t('notification.unread') }}</span>
							</div>
							<div class="detail">
								<div class="sender">
									<span>{{ n.doer ? n.doerName : $t('notification.system') }}</span>
									<span
										v-tooltip="formatDateLong(n.created)"
										class="created"
									>
										{{ formatDisplayDate(n.created) }}
									</span>
								</div>
								<div class="subject">
									{{ n.text }}
								</div>
							</div>
						</div>
						<p
							v-if="!inbox.isPending.value && notifications.length === 0"
							class="nothing"
						>
							{{ $t('notification.none') }}<br>
							<span class="explainer">
								{{ $t('notification.explainer') }}
							</span>
						</p>
					</WowScrollArea>
					<template #footer>
						<XButton
							v-if="unreadNotifications > 0"
							data-sound="page-turn"
							@click="markAllRead"
						>
							{{ $t('notification.markAllRead') }}
						</XButton>
						<XButton
							v-if="notifications.length > 0"
							data-sound="menu-open"
							@click="confirmingClear = true"
						>
							{{ $t('notification.clearAll') }}
						</XButton>
						<XButton
							v-if="inbox.hasNextPage.value"
							class="is-end"
							:loading="inbox.isFetchingNextPage.value"
							@click="inbox.fetchNextPage()"
						>
							{{ $t('notification.loadMore') }}
						</XButton>
					</template>
				</QuestLogFrame>
			</div>
		</CustomTransition>

		<!-- The same Yes/No popup as Abandon: Delete All empties the whole mailbox. -->
		<Modal
			:enabled="confirmingClear"
			escape-sound="menu-close"
			@close="confirmingClear = false"
			@submit="clearAll"
		>
			<template #header>
				{{ $t('notification.clearAllConfirm') }}
			</template>
			<template #actions>
				<XButton
					v-cy="'modalPrimary'"
					@click="clearAll"
				>
					{{ $t('misc.doit') }}
				</XButton>
				<XButton
					data-sound="menu-close"
					@click="confirmingClear = false"
				>
					{{ $t('misc.no') }}
				</XButton>
			</template>
		</Modal>
	</div>
</template>

<script lang="ts" setup>
import {computed, onMounted, onUnmounted, ref} from 'vue'
import {useRouter, isNavigationFailure, NavigationFailureType} from 'vue-router'
import {useInfiniteQuery} from '@tanstack/vue-query'
import {
	notificationsQuery,
	useMarkNotificationReadMutation,
	useMarkAllNotificationsReadMutation,
	useClearNotificationsMutation,
} from '@/client/queries/notifications'
import {NOTIFICATION_NAMES, notificationDoer, notificationRoute, notificationText} from '@/helpers/notification'
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import BaseButton from '@/components/base/BaseButton.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'
import Modal from '@/components/misc/Modal.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import WowScrollArea from '@/components/quest-log/WowScrollArea.vue'
import {closeWhenClickedOutside} from '@/helpers/closeWhenClickedOutside'
import {formatDateLong, formatDisplayDate} from '@/helpers/time/formatDate'
import {getDisplayName} from '@/helpers/user'
import {useAuthStore} from '@/stores/auth'
import {useWebSocket} from '@/composables/useWebSocket'
import {playSound} from '@/helpers/wowSound'
import {useEventListener} from '@vueuse/core'
import XButton from '@/components/input/Button.vue'

const {authenticated, isAwaitingFirstConnection} = useWebSocket()
const authStore = useAuthStore()
const router = useRouter()
const inbox = useInfiniteQuery(computed(() => ({
	...notificationsQuery(),
	// A fetch before the socket subscribes would be refetched by the subscribe sweep.
	enabled: !isAwaitingFirstConnection(),
	refetchInterval: authenticated.value ? false : 10_000,
})))
const readMutation = useMarkNotificationReadMutation()
const readAllMutation = useMarkAllNotificationsReadMutation()
const clearMutation = useClearNotificationsMutation()
// A notification arriving between page loads shifts the offsets and repeats a row on the next page.
const loadedNotifications = computed(() => [...new Map((inbox.data.value?.pages ?? [])
	.flatMap(page => page.items)
	.map(n => [n.id, n] as const)).values()])
const notifications = computed(() => loadedNotifications.value.flatMap(n => {
	if (!n.name || !n.id) return []
	const doer = notificationDoer(n)
	return [{
		id: n.id,
		name: n.name,
		created: n.created,
		doer,
		doerName: getDisplayName(doer),
		text: notificationText(n, authStore.info),
		route: notificationRoute(n),
		read: parseDateOrNull(n.read_at) !== null,
	}]
}))
type NotificationRow = typeof notifications.value[number]
const unreadNotifications = computed(() => notifications.value.filter(n => !n.read).length)
const showNotifications = ref(false)
// The Delete All confirmation. While it is open, Escape belongs to it, not to Mail beneath it.
const confirmingClear = ref(false)
const popup = ref<HTMLElement | null>(null)

onMounted(() => document.addEventListener('click', hidePopup))
onUnmounted(() => document.removeEventListener('click', hidePopup))

// A click inside the Delete All confirmation (a dialog teleported to the body) is not a click outside Mail.
function hidePopup(e: MouseEvent) {
	if (e.composedPath().some(target => target instanceof HTMLDialogElement)) {
		return
	}
	if (showNotifications.value && popup.value !== null) {
		closeWhenClickedOutside(e, popup.value, () => showNotifications.value = false)
	}
}

const trigger = ref<InstanceType<typeof BaseButton> | null>(null)

// Escape closes Mail and nothing else, the way the game peels off one window per press.
// On the document, so it runs before the window-level useGameEscape sees the key.
useEventListener(document, 'keydown', (e: KeyboardEvent) => {
	if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented || !showNotifications.value || confirmingClear.value) {
		return
	}
	e.preventDefault()
	playSound('window-close')
	const hadFocus = popup.value?.contains(document.activeElement) ?? false
	showNotifications.value = false
	if (hadFocus) {
		trigger.value?.$el?.focus()
	}
})

async function to(n: NotificationRow) {
	if (!n.route) return
	// A quest letter plays the quest log's open sound when the quest opens; a guild letter opens a plain window.
	if (n.name === NOTIFICATION_NAMES.TEAM_MEMBER_ADDED) playSound('window-open')
	readMutation.mutate(n.id)
	showNotifications.value = false
	const failure = await router.push(n.route)
	if (isNavigationFailure(failure, NavigationFailureType.duplicated)) router.go(0)
}

function markAllRead() { readAllMutation.mutate() }
function clearAll() {
	playSound('quest-abandon')
	confirmingClear.value = false
	clearMutation.mutate()
}
</script>

<style lang="scss" scoped>
// Mail opens as the Classic inbox: the portrait frame with the letters icon, a parchment
// page with one letter per row (item slot, gold sender, white subject) and the red
// buttons in the bottom row.
.notifications {
	display: flex;

	.trigger-button {
		inline-size: 100%;
		position: relative;
	}

	.unread-indicator {
		position: absolute;
		inset-block-start: 1rem;
		inset-inline-end: .5rem;
		inline-size: .6rem;
		block-size: .6rem;
		background: var(--wow-gold);
		border-radius: 100%;
		box-shadow: 0 0 0 1px #000000;
	}
}

.notifications-list {
	position: absolute;
	z-index: 10;
	inset-inline-end: .5rem;
	inset-block-start: calc(100% + .25rem);
	inline-size: wow-px(340);
	max-inline-size: calc(100vw - 1rem);
	text-shadow: 1px 1px 0 #000000;

	// On a phone Mail covers most of the page, so the page around it dims and no cut-off
	// quest line peeks out under the frame's edge.
	@media screen and (max-width: $tablet) {
		box-shadow: 0 0 0 100vmax rgba(0, 0, 0, .8);
	}
}

.mail-frame {
	margin: 0;
}

.unread-count {
	@include wow-text-gold;
}

// A link in the control band, like the links in a chat line.
.action-link {
	margin-inline-start: auto;
	padding: .35rem .25rem;
	color: var(--wow-header);

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
	}
}

// The parchment page, with the scroll bar out in the frame's channel (11-29 art pixels from
// the right edge, while the body ends 36 from it). ui-mailframebg holds the page in its top
// left 320x355 art pixels.
.letters {
	--bar-gap: #{wow-px(5)};

	margin-inline-end: wow-px(-25);
	color: var(--wow-white);
	font-size: .85rem;

	:deep(.wow-scroll__viewport) {
		max-block-size: min(#{wow-px(330)}, calc(100dvh - 12rem));
		padding: wow-px(6) wow-px(4) wow-px(6) wow-px(6);
		background: url('#{$wow-textures}/mailframe/ui-mailframebg.png') 0 0 / 160% 144.2% no-repeat;
		overscroll-behavior: contain;

		@at-root .no-wow-assets & {
			background: #a8803f;
		}
	}
}

.single-notification {
	display: flex;
	align-items: center;
	gap: wow-px(6);
	padding: wow-px(3) wow-px(2);
	// The faint rule the game draws under each letter.
	border-block-end: 1px solid rgba(60, 35, 10, .35);

	&.is-clickable {
		cursor: pointer;
	}

	&:hover {
		background: url('#{$wow-textures}/friendsframe/ui-friendsframe-highlightbar.png') center / 100% 100% no-repeat;
	}
}

// The letter's item slot: the slot from mailitemborder (its left 46x46 art pixels) with the
// letter icon inside. A read letter keeps the empty slot's stamp.
.read-indicator {
	flex: 0 0 auto;
	position: relative;
	inline-size: wow-px(34);
	block-size: wow-px(34);
	background: url('#{$wow-textures}/mailframe/mailitemborder.png') 0 0 / 556.5% 139.1% no-repeat;

	&:not(.read)::after {
		content: '';
		position: absolute;
		inset: 12%;
		background: url('#{$wow-textures}/icons/inv_letter_15.png') center / cover no-repeat;
	}
}

.detail {
	flex: 1 1 auto;
	min-inline-size: 0;
	overflow-wrap: anywhere;
}

.sender {
	@include wow-text-gold;
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	column-gap: .5rem;
}

// Green like the days left on a letter, outlined so it reads on the parchment.
.created {
	color: var(--wow-green);
	text-shadow:
		1px 1px 0 #000000,
		-1px -1px 0 #000000,
		1px -1px 0 #000000,
		-1px 1px 0 #000000;
}

.checking,
.nothing {
	padding: 1rem .5rem;
	text-align: center;
}

.explainer {
	font-size: .8rem;
}
</style>
