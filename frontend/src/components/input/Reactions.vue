<script setup lang="ts">
import type {ReactionInput, ReactionUsers} from '@/client/queries/reactions'
import EmojiPicker from '@/components/input/EmojiPicker.vue'
import {useSetReactionMutation} from '@/client/queries/reactions'
import BaseButton from '@/components/base/BaseButton.vue'
import {getDisplayName} from '@/helpers/user'
import {useI18n} from 'vue-i18n'
import {nextTick, ref, useId} from 'vue'
import Popup from '@/components/misc/Popup.vue'
import {useAuthStore} from '@/stores/auth'
import {playSound} from '@/helpers/wowSound'

type ReactionSubject = {
	entityKind: 'tasks',
	taskId?: never,
} | {
	entityKind: 'comments',
	taskId: number,
}

const props = withDefaults(defineProps<ReactionSubject & {
	entityId: number,
	modelValue?: ReactionUsers,
	disabled?: boolean,
	// The add button stays out of sight; a menu entry opens the picker through openEmojiPicker.
	hideAddButton?: boolean,
}>(), {
	modelValue: undefined,
	disabled: false,
	hideAddButton: false,
})

const authStore = useAuthStore()
const {t} = useI18n()
const reactionMutation = useSetReactionMutation()

async function setReaction(value: string, remove: boolean) {
	if (props.disabled || reactionMutation.isPending.value || !authStore.info) return
	const user = {
		id: authStore.info.id,
		name: authStore.info.name,
		username: authStore.info.username,
	}
	const input: ReactionInput = props.entityKind === 'comments'
		? {
			kind: 'comments',
			taskId: props.taskId,
			id: props.entityId,
			value,
			remove,
			user,
		}
		: {
			kind: 'tasks',
			id: props.entityId,
			value,
			remove,
			user,
		}
	try {
		await reactionMutation.mutateAsync(input)
	} catch {
		return
	}
	if (!remove) playSound('click')
	if (props.entityId !== input.id || props.entityKind !== input.kind) return
	if (showEmojiPicker.value) closeEmojiPicker()
}

function addReaction(value: string) {
	return setReaction(value, false)
}

function removeReaction(value: string) {
	return setReaction(value, true)
}

function getReactionTooltip(users: ReactionUsers[string], value: string | number) {
	const names = (users ?? []).map(u => getDisplayName(u))
	const valueStr = String(value)

	if (names.length === 1) {
		return t('reaction.reactedWith', {user: names[0], value: valueStr})
	}

	if (names.length > 1 && names.length < 10) {
		return t('reaction.reactedWithAnd', {
			users: names.slice(0, names.length - 1).join(', '),
			lastUser: names[names.length - 1],
			value: valueStr,
		})
	}

	return t('reaction.reactedWithAndMany', {
		users: names.slice(0, 10).join(', '),
		num: names.length - 10,
		value: valueStr,
	})
}

const showEmojiPicker = ref(false)
const emojiPickerButtonRef = ref<InstanceType<typeof BaseButton> | null>(null)
const pickerId = useId()

// Opened from a chat line's React entry, with the sound the picker's own button makes.
function openEmojiPicker() {
	if (props.disabled || showEmojiPicker.value) return
	playSound('menu-open')
	showEmojiPicker.value = true
}

defineExpose({openEmojiPicker})

async function closeEmojiPicker() {
	showEmojiPicker.value = false
	await nextTick()
	emojiPickerButtonRef.value?.$el?.focus()
}

// Escape in the picker closes it with the menu sound.
function dismissEmojiPicker() {
	playSound('menu-close')
	closeEmojiPicker()
}

function hasCurrentUserReactedWithEmoji(value: string | number): boolean {
	if (!props.modelValue || !authStore.info) return false
	const user = props.modelValue[String(value)]?.find(u => u.id === authStore.info!.id)
	return typeof user !== 'undefined'
}

async function toggleReaction(value: string | number) {
	const valueStr = String(value)
	if (hasCurrentUserReactedWithEmoji(valueStr)) {
		return removeReaction(valueStr)
	}

	return addReaction(valueStr)
}
</script>

<template>
	<div class="reactions">
		<BaseButton
			v-for="(users, value) in modelValue"
			:key="'button' + value"
			v-tooltip="getReactionTooltip(users, value)"
			class="reaction-button"
			:class="{'current-user-has-reacted': hasCurrentUserReactedWithEmoji(value)}"
			:disabled="disabled"
			:aria-disabled="reactionMutation.isPending.value || undefined"
			:aria-pressed="hasCurrentUserReactedWithEmoji(value)"
			@click="toggleReaction(value)"
		>
			<span class="reaction-button__emoji">{{ value }}</span>
			<span class="reaction-button__count">{{ users?.length }}</span>
		</BaseButton>
		<Popup
			v-if="!disabled"
			v-model:open="showEmojiPicker"
			:anchor="emojiPickerButtonRef?.$el"
			placement="bottom-start"
		>
			<template #trigger="{toggle}">
				<BaseButton
					ref="emojiPickerButtonRef"
					v-tooltip="$t('reaction.add')"
					class="reaction-add"
					:class="{'is-open': showEmojiPicker, 'is-out-of-sight': hideAddButton}"
					:tabindex="hideAddButton ? -1 : undefined"
					:aria-hidden="hideAddButton || undefined"
					:aria-expanded="showEmojiPicker"
					:aria-controls="showEmojiPicker ? pickerId : undefined"
					@click.stop="toggle"
				>
					<span class="is-sr-only">{{ $t('reaction.add') }}</span>
				</BaseButton>
			</template>
			<template #content>
				<EmojiPicker
					v-if="showEmojiPicker"
					:id="pickerId"
					@select="addReaction"
					@keydown.esc.stop.prevent="dismissEmojiPicker"
				/>
			</template>
		</Popup>
	</div>
</template>

<style scoped lang="scss">
// Reactions sit in a row of Classic item slots: the emoji as the item, the number of
// people as its stack count, your own reaction lit like a checked action button.
// The chat frame's emote button adds one; it stays dim until the row is pointed at or focused.
.reactions {
	position: relative;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: wow-px(4);
}

.reaction-button {
	position: relative;
	display: inline-grid;
	place-items: center;
	inline-size: wow-px(26);
	block-size: wow-px(26);
	background: url('#{$wow-textures}/buttons/ui-quickslot2.png') center / 142% 142% no-repeat;

	&:hover::after,
	&.current-user-has-reacted::after {
		content: '';
		position: absolute;
		inset: 0;
		background: url('#{$wow-textures}/buttons/checkbuttonhilight.png') center / 100% 100% no-repeat;
		mix-blend-mode: screen;
		pointer-events: none;
	}

	&:hover:not(.current-user-has-reacted)::after {
		background-image: url('#{$wow-textures}/buttons/buttonhilight-square.png');
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: 1px;
	}
}

.reaction-button__emoji {
	font-size: wow-px(14);
	line-height: 1;
}

// The stack count: small white numerals with a hard black outline in the bottom corner.
.reaction-button__count {
	position: absolute;
	inset-block-end: wow-px(1);
	inset-inline-end: wow-px(3);
	font-family: $wow-font;
	font-size: wow-px(10);
	line-height: 1;
	color: var(--wow-white);
	text-shadow: -1px -1px 0 #000000, 1px -1px 0 #000000, -1px 1px 0 #000000, 1px 1px 0 #000000;
}

.reaction-add {
	inline-size: wow-px(26);
	block-size: wow-px(26);
	background: url('#{$wow-textures}/chatframe/ui-chaticon-chat-up.png') center / 100% 100% no-repeat;
	opacity: .55;
	transition: opacity $transition;

	.reactions:hover &,
	.reactions:focus-within &,
	&.is-open {
		opacity: 1;
	}

	&:active,
	&.is-open {
		background-image: url('#{$wow-textures}/chatframe/ui-chaticon-chat-down.png');
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: 1px;
	}

	// Still laid out, so the picker has a place to open from.
	&.is-out-of-sight {
		position: absolute;
		visibility: hidden;
	}
}
</style>
