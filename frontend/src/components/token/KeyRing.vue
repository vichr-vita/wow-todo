<!-- The player's keys laid out like the Create Macros window: a grid of item slots, one per key,
and below it the chosen key with its name, dates, what it opens and its buttons.
Used by the Keys, Assistant and Bots option panels. -->
<script setup lang="ts">
import {computed, ref} from 'vue'
import {useNow} from '@vueuse/core'

import XButton from '@/components/input/Button.vue'
import type {ApiToken} from '@/client/generated'
import {isApiTokenExpired} from '@/helpers/apiToken'
import {formatDateSince, formatDisplayDate} from '@/helpers/time/formatDate'
import {useApiTokenLabels} from './useApiTokenLabels'

const props = withDefaults(defineProps<{
	tokens: ApiToken[]
	canRotate?: boolean
}>(), {
	canRotate: false,
})

defineEmits<{
	rotate: [token: ApiToken]
	delete: [token: ApiToken]
}>()

const SLOTS_PER_ROW = 6

const now = useNow({interval: 60_000})
const {groupLabel} = useApiTokenLabels()
const selectedId = ref<number>()
const selected = computed(() => props.tokens.find(token => token.id === selectedId.value) ?? props.tokens[0])
// Empty slots fill the last row, the way the macro grid always shows whole rows.
const emptySlots = computed(() => {
	const filled = props.tokens.length % SLOTS_PER_ROW
	return props.tokens.length === 0 ? SLOTS_PER_ROW : filled === 0 ? 0 : SLOTS_PER_ROW - filled
})

// The icon hints at what a key is for: an orb for an assistant, a watch for a calendar,
// a letter for the mail courier, and a plain key otherwise.
function iconFor(token: ApiToken): string {
	const groups = Object.keys(token.permissions ?? {})
	if (groups.includes('mcp')) return 'inv_misc_orb_01'
	if (groups.length === 1 && groups[0] === 'caldav') return 'inv_misc_pocketwatch_01'
	if (groups.length === 1 && groups[0] === 'feeds') return 'inv_letter_15'
	return 'inv_misc_key_03'
}

function opens(token: ApiToken): string {
	return Object.keys(token.permissions ?? {}).map(groupLabel).join(', ')
}

function expired(token: ApiToken) {
	return isApiTokenExpired(token, now.value.getTime())
}
</script>

<template>
	<div class="key-ring">
		<ul class="key-slots">
			<li
				v-for="token in tokens"
				:key="token.id"
				class="key-cell"
			>
				<button
					type="button"
					class="key-slot"
					:class="{'is-selected': token.id === selected?.id, 'is-expired': expired(token)}"
					:aria-pressed="token.id === selected?.id"
					:aria-label="$t('user.settings.apiTokens.slot', {title: token.title})"
					data-sound="click"
					@click="selectedId = token.id"
				>
					<img
						:src="`/wow/textures/icons/${iconFor(token)}.png`"
						alt=""
					>
				</button>
				<span class="key-name">{{ token.title }}</span>
			</li>
			<li
				v-for="n in emptySlots"
				:key="`empty-${n}`"
				class="key-cell"
				aria-hidden="true"
			>
				<span class="key-slot is-empty" />
			</li>
		</ul>

		<p
			v-if="tokens.length === 0"
			class="key-ring-empty"
		>
			{{ $t('user.settings.apiTokens.empty') }}
		</p>

		<section
			v-if="selected"
			class="key-detail"
			:aria-label="selected.title"
		>
			<span class="key-slot is-large">
				<img
					:src="`/wow/textures/icons/${iconFor(selected)}.png`"
					alt=""
				>
			</span>
			<div class="key-facts">
				<h5 class="key-title">
					{{ selected.title }}
				</h5>
				<p
					v-if="expired(selected)"
					class="key-expired"
				>
					{{ $t('user.settings.apiTokens.expired', {ago: formatDateSince(selected.expires_at)}) }}
				</p>
				<p v-else>
					{{ $t('user.settings.apiTokens.expires', {date: formatDisplayDate(selected.expires_at)}) }}
				</p>
				<p class="key-forged">
					{{ $t('user.settings.apiTokens.forged', {date: formatDisplayDate(selected.created)}) }}
				</p>
				<p
					v-if="opens(selected)"
					class="key-opens"
				>
					<span class="key-opens-label">{{ $t('user.settings.apiTokens.attributes.permissions') }}:</span>
					{{ opens(selected) }}
				</p>
			</div>
			<div class="key-actions">
				<XButton
					v-if="canRotate"
					:shadow="false"
					:wrap="false"
					data-sound="menu-open"
					@click="$emit('rotate', selected)"
				>
					{{ $t('user.settings.apiTokens.rotate.action') }}
				</XButton>
				<XButton
					:shadow="false"
					:wrap="false"
					data-sound="menu-open"
					@click="$emit('delete', selected)"
				>
					{{ $t('user.settings.apiTokens.destroy') }}
				</XButton>
			</div>
		</section>
	</div>
</template>

<style lang="scss" scoped>
.key-ring {
	margin-block: wow-px(10);
}

// The inset well of the macro grid: a dark box with a thin metal border.
.key-slots {
	display: grid;
	grid-template-columns: repeat(6, wow-px(62));
	justify-content: start;
	gap: wow-px(8) wow-px(10);
	margin: 0;
	padding: wow-px(10);
	list-style: none;
	background: rgba(0, 0, 0, .6);
	border: 1px solid rgba(107, 100, 87, .6);
	inline-size: fit-content;
	max-inline-size: 100%;

	@media screen and (max-width: $tablet) {
		grid-template-columns: repeat(auto-fill, minmax(wow-px(62), 1fr));
		inline-size: auto;
		gap: wow-px(6);
	}
}

.key-cell {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: wow-px(3);
	min-inline-size: 0;
}

// One action-bar slot: the icon inside the quick slot bevel.
.key-slot {
	position: relative;
	display: block;
	inline-size: wow-px(36);
	block-size: wow-px(36);
	padding: 0;
	border: 0;
	background: #000000;
	cursor: pointer;

	img {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}

	&::after {
		content: '';
		position: absolute;
		inset: calc(#{wow-px(36)} * -13 / 37);
		background: url('#{$wow-textures}/buttons/ui-quickslot2.png') center / 100% 100% no-repeat;
		pointer-events: none;
	}

	&:hover::before,
	&.is-selected::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		background: url('#{$wow-textures}/buttons/buttonhilight-square.png') center / 100% 100% no-repeat;
		mix-blend-mode: screen;
		pointer-events: none;
	}

	&.is-selected::before {
		background-image: url('#{$wow-textures}/buttons/checkbuttonhilight.png');
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: wow-px(3);
	}

	&.is-expired img {
		filter: grayscale(1) brightness(.7);
	}

	&.is-empty {
		cursor: default;
		background: url('#{$wow-textures}/buttons/ui-emptyslot.png') center / 160% 160% no-repeat;

		&::after {
			display: none;
		}
	}

	&.is-large {
		inline-size: wow-px(40);
		block-size: wow-px(40);
		cursor: default;
		flex: none;

		&::after {
			inset: calc(#{wow-px(40)} * -13 / 37);
		}
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);

		&::after {
			display: none;
		}
	}
}

.key-name {
	max-inline-size: 100%;
	font-size: .75rem;
	line-height: 1.15;
	text-align: center;
	color: var(--wow-white);
	overflow-wrap: break-word;
}

.key-ring-empty {
	margin-block-start: wow-px(6);
	color: var(--wow-gray);
}

// The chosen key, laid out like the macro header: big icon, gold name, the facts in white.
.key-detail {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: wow-px(8) wow-px(14);
	margin-block-start: wow-px(14);
	padding-block-start: wow-px(10);
	border-block-start: 1px solid rgba(107, 100, 87, .5);
}

.key-facts {
	flex: 1 1 wow-px(160);
	min-inline-size: 0;

	p {
		margin: 0;
		line-height: 1.4;
	}
}

.key-title {
	@include wow-text-gold;
	margin: 0 0 wow-px(2);
	font-size: 1.25rem;
	font-weight: 400;
	overflow-wrap: anywhere;
}

.key-expired {
	color: var(--wow-red);
}

.key-forged {
	color: var(--wow-gray);
}

.key-opens-label {
	@include wow-text-gold;
}

.key-actions {
	display: flex;
	flex-wrap: wrap;
	gap: wow-px(6);
}
</style>
