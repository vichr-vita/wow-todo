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
				:data-sound="showNotifications ? 'menu-close' : 'menu-open'"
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
				<div class="head">
					<span>{{ $t('notification.title') }}</span>
					<div class="actions">
						<BaseButton
							v-if="notifications.length > 0"
							class="action-link"
							@click="clearAll"
						>
							{{ $t('notification.clearAll') }}
						</BaseButton>
						<BaseButton
							v-tooltip="$t('notification.subscribeFeed')"
							class="action-link"
							:aria-label="$t('notification.subscribeFeed')"
							:to="{name: 'user.settings.feeds'}"
							@click="showNotifications = false"
						>
							{{ $t('notification.feed') }}
						</BaseButton>
					</div>
				</div>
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
					<User
						v-if="n.doer"
						:user="n.doer"
						:show-username="false"
						:avatar-size="16"
					/>
					<div class="detail">
						<div>
							<span
								v-if="n.doer"
								class="has-text-weight-bold mie-1"
							>
								{{ n.doerName }}
							</span>
							{{ n.text }}
						</div>
						<span
							v-tooltip="formatDateLong(n.created)"
							class="created"
						>
							{{ formatDisplayDate(n.created) }}
						</span>
					</div>
				</div>
				<XButton
					v-if="inbox.hasNextPage.value"
					variant="tertiary"
					class="mbs-2 is-fullwidth"
					:loading="inbox.isFetchingNextPage.value"
					@click="inbox.fetchNextPage()"
				>
					{{ $t('notification.loadMore') }}
				</XButton>
				<XButton
					v-if="notifications.length > 0 && unreadNotifications > 0"
					variant="tertiary"
					class="mbs-2 is-fullwidth"
					@click="markAllRead"
				>
					{{ $t('notification.markAllRead') }}
				</XButton>
				<p
					v-if="notifications.length === 0"
					class="nothing"
				>
					{{ $t('notification.none') }}<br>
					<span class="explainer">
						{{ $t('notification.explainer') }}
					</span>
				</p>
			</div>
		</CustomTransition>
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
import {notificationDoer, notificationRoute, notificationText} from '@/helpers/notification'
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import BaseButton from '@/components/base/BaseButton.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'
import User from '@/components/misc/User.vue'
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
const popup = ref<HTMLElement | null>(null)

onMounted(() => document.addEventListener('click', hidePopup))
onUnmounted(() => document.removeEventListener('click', hidePopup))

function hidePopup(e: MouseEvent) {
	if (showNotifications.value && popup.value !== null) {
		closeWhenClickedOutside(e, popup.value, () => showNotifications.value = false)
	}
}

const trigger = ref<InstanceType<typeof BaseButton> | null>(null)

// Escape closes Mail and nothing else, the way the game peels off one window per press.
// On the document, so it runs before the window-level useGameEscape sees the key.
useEventListener(document, 'keydown', (e: KeyboardEvent) => {
	if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented || !showNotifications.value) {
		return
	}
	e.preventDefault()
	playSound('menu-close')
	const hadFocus = popup.value?.contains(document.activeElement) ?? false
	showNotifications.value = false
	if (hadFocus) {
		trigger.value?.$el?.focus()
	}
})

async function to(n: NotificationRow) {
	if (!n.route) return
	readMutation.mutate(n.id)
	showNotifications.value = false
	const failure = await router.push(n.route)
	if (isNavigationFailure(failure, NavigationFailureType.duplicated)) router.go(0)
}

function markAllRead() { readAllMutation.mutate() }
function clearAll() { clearMutation.mutate() }
</script>

<style lang="scss" scoped>
// The mailbox opens as a Classic dialog frame: gold title over a divider, white lines,
// grey timestamps and the gold highlight bar under the hovered line.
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

	.notifications-list {
		@include wow-dialog;
		position: absolute;
		z-index: 10;
		inset-inline-end: 1rem;
		inset-block-start: calc(100% + .5rem);
		max-block-size: 400px;
		overflow-y: auto;
		inline-size: 350px;
		max-inline-size: calc(100vw - 2rem);
		padding: .6rem .7rem .75rem;
		color: var(--wow-white);
		font-size: .85rem;
		text-shadow: 1px 1px 0 #000000;

		@media screen and (max-width: $tablet) {
			max-block-size: calc(100vh - 1rem - #{$navbar-height});
		}

		.head {
			display: flex;
			align-items: center;
			justify-content: space-between;
			margin-block-end: .35rem;
			padding: .2rem .5rem .55rem;
			// The divider art fills the top quarter and the left three quarters of its texture; it is
			// stretched so the art alone spans the row.
			background: url('#{$wow-textures}/dialogframe/ui-dialogbox-divider.png') 0 calc(100% + #{wow-px(24)}) / 133% #{wow-px(32)} no-repeat;
			color: var(--wow-gold);
			font-family: $wow-font;
			font-size: 1rem;

			.actions {
				display: flex;
				align-items: center;
				gap: .75rem;
			}

			// Small text links, like the links in a chat line.
			.action-link {
				color: var(--wow-header);
				font-size: .8rem;

				&:hover,
				&:focus-visible {
					color: var(--wow-white);
				}
			}
		}

		.single-notification {
			display: flex;
			align-items: center;
			padding: .25rem 0;

			&.is-clickable {
				cursor: pointer;
			}

			// The bar is drawn additively in the game, so it only tints the dark box.
			&:hover {
				background:
					linear-gradient(rgba(0, 0, 0, .55), rgba(0, 0, 0, .55)),
					url('#{$wow-textures}/friendsframe/ui-friendsframe-highlightbar.png') center / 100% 100% no-repeat;
			}

			.read-indicator {
				inline-size: .35rem;
				block-size: .35rem;
				background: var(--wow-gold);
				border-radius: 100%;
				margin: 0 .5rem;
				flex-shrink: 0;

				&.read {
					background: transparent;
				}
			}

			.user {
				display: inline-flex;
				align-items: center;
				inline-size: auto;
				margin: 0 .5rem;

				.avatar {
					block-size: 16px;
				}

				img {
					margin-inline-end: 0;
				}
			}

			.detail {
				min-inline-size: 0;
				overflow-wrap: anywhere;

				.has-text-weight-bold {
					color: var(--wow-gold);
					font-weight: 400 !important;
				}
			}

			.created {
				color: var(--wow-gray);
				font-size: .9em;
			}

			&:last-child {
				margin-block-end: .25rem;
			}

			a {
				color: var(--wow-gold);
			}
		}

		.nothing {
			padding: 1rem .5rem;
			color: var(--wow-white);
			text-align: center;

			.explainer {
				color: var(--wow-gray);
				font-size: .75rem;
			}
		}
	}
}
</style>
