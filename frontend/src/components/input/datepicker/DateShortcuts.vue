<template>
	<div
		class="date-shortcuts"
		:class="`date-shortcuts--${layout}`"
	>
		<div
			v-if="layout === 'list'"
			class="date-shortcuts__heading"
		>
			{{ $t('input.datepicker.quickSelect') }}
		</div>
		<BaseButton
			v-for="(shortcut, index) in shortcuts"
			:key="shortcut.key"
			:ref="el => shortcutButtons.set(shortcut.key, el as InstanceType<typeof BaseButton> | null)"
			class="datepicker__quick-select-date date-shortcuts__item"
			:class="{'is-active': isSameDay(shortcut.date, active)}"
			data-sound="click"
			@click.stop="emit('select', shortcut.date)"
			@keydown.up.prevent="focusShortcut(index - 1)"
			@keydown.down.prevent="focusShortcut(index + 1)"
			@keydown.enter.prevent="confirmShortcut(shortcut.date)"
		>
			<span class="date-shortcuts__icon">
				<Icon :icon="shortcut.icon" />
			</span>
			<span class="date-shortcuts__label">{{ $t(`input.datepicker.${shortcut.key}`) }}</span>
			<span
				v-if="layout === 'list'"
				class="date-shortcuts__weekday"
			>{{ shortcut.weekday }}</span>
		</BaseButton>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import BaseButton from '@/components/base/BaseButton.vue'

import {formatDate} from '@/helpers/time/formatDate'
import {isSameDay} from '@/helpers/time/dateMath'
import {buildDateShortcuts, type DateShortcutKey} from '@/helpers/time/dateShortcuts'
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

withDefaults(defineProps<{
	layout?: 'list' | 'chips'
	active?: Date | null
}>(), {
	layout: 'list',
	active: null,
})

const emit = defineEmits<{
	select: [date: Date]
	confirm: []
}>()

const ICONS: Record<DateShortcutKey, IconProp> = {
	today: ['far', 'calendar-alt'],
	tomorrow: ['far', 'sun'],
	nextMonday: 'coffee',
	thisWeekend: 'cocktail',
	laterThisWeek: 'chess-knight',
	nextWeek: 'forward',
	nextWeekend: 'umbrella-beach',
	endOfMonth: 'flag-checkered',
	inAMonth: 'calendar-plus',
}

const shortcuts = computed(() => buildDateShortcuts().map(shortcut => ({
	...shortcut,
	icon: ICONS[shortcut.key],
	weekday: formatDate(shortcut.date, 'ddd'),
})))
const shortcutButtons = new Map<DateShortcutKey, InstanceType<typeof BaseButton> | null>()

function focusShortcut(index: number) {
	const shortcut = shortcuts.value[index]
	if (shortcut) {
		shortcutButtons.get(shortcut.key)?.focus()
	}
}

function confirmShortcut(date: Date) {
	emit('select', date)
	emit('confirm')
}
</script>

<style lang="scss" scoped>
// Quick picks are list rows on the dark box: white names with gold icons, the
// quest log's highlight bar on hover and on the active pick.
.date-shortcuts--list {
	display: flex;
	flex-direction: column;
	gap: .125rem;
	padding: .5rem;
	border-inline-end: 1px solid rgba(107, 100, 87, .6);
	inline-size: 13rem;
	flex-shrink: 0;
	// The calendar sets the height; the list stretches to it and scrolls.
	contain: size;
	overflow-y: auto;

	.date-shortcuts__heading {
		@include wow-text-gold;
		font-size: .85rem;
		padding: .125rem .5rem .375rem;
	}

	.date-shortcuts__item {
		display: flex;
		align-items: center;
		gap: .5rem;
		inline-size: 100%;
		padding: .375rem .5rem;
		border-radius: 0;
		font-size: .9rem;
		@include wow-text-highlight;
		text-align: start;

		&:hover {
			// The game tints this grey texture with the row's colour; multiply does the same here.
			background: url('#{$wow-textures}/questframe/ui-questlogtitlehighlight.png') center / 100% 100% no-repeat var(--wow-gold);
			background-blend-mode: multiply;
		}

		&.is-active {
			background: url('#{$wow-textures}/buttons/ui-listbox-highlight.png') center / 100% 100% no-repeat;
		}
	}

	.date-shortcuts__icon {
		inline-size: 1rem;
		text-align: center;
		font-size: .8rem;
		color: var(--wow-gold);
	}

	.date-shortcuts__weekday {
		margin-inline-start: auto;
		color: var(--wow-header);
		font-size: .8rem;
		text-transform: capitalize;
	}
}

// On phones the picks wrap into rows of small red panel buttons above the calendar.
.date-shortcuts--chips {
	display: flex;
	flex-wrap: wrap;
	gap: .375rem;
	padding: .75rem 1rem;
	border-block-end: 1px solid rgba(107, 100, 87, .6);

	.date-shortcuts__item {
		display: inline-flex;
		align-items: center;
		gap: .25rem;
		flex-shrink: 0;
		min-block-size: var(--wow-button-height);
		padding: 0 .375rem;
		border-style: solid;
		border-color: transparent;
		border-width: wow-px(6) wow-px(10) wow-px(7);
		@include wow-button-texture('up');
		font-size: .85rem;
		@include wow-text-gold;
		white-space: nowrap;

		&.is-active {
			@include wow-button-texture('down');
			color: var(--wow-white);
		}
	}

	.date-shortcuts__icon {
		font-size: .72rem;
	}
}
</style>
