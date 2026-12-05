<template>
	<div
		class="datepicker-popup"
		:class="{'datepicker-popup--no-shortcuts': !showShortcuts}"
	>
		<p
			v-if="title !== ''"
			class="datepicker-popup__title"
			aria-hidden="true"
		>
			{{ title }}
		</p>
		<DatepickerInline
			:model-value="modelValue"
			:show-shortcuts="showShortcuts"
			:shortcuts-layout="isMobile ? 'chips' : 'sidebar'"
			:large="isMobile"
			:min-date="minDate"
			@update:modelValue="value => emit('update:modelValue', value)"
			@confirm="confirm"
		/>

		<div class="datepicker-popup__footer">
			<div class="datepicker-popup__summary">
				<span>{{ modelValue === null ? $t('input.datepicker.noDate') : formatDate(modelValue, summaryFormat) }}</span>
			</div>
			<!-- On mobile the sheet header carries Clear. -->
			<XButton
				v-if="!isMobile"
				variant="secondary"
				:shadow="false"
				@click.stop="emit('update:modelValue', null)"
			>
				{{ $t('input.datepicker.clear') }}
			</XButton>
			<XButton
				v-cy="'closeDatepicker'"
				class="datepicker__close-button"
				:shadow="false"
				:disabled="confirmDisabled"
				@click.stop="confirm"
			>
				{{ $t('misc.confirm') }}
			</XButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import DatepickerInline from '@/components/input/DatepickerInline.vue'

import {formatDate} from '@/helpers/time/formatDate'
import {useTimeFormat} from '@/composables/useTimeFormat'
import {TIME_FORMAT} from '@/constants/timeFormat'
import {useIsMobile} from '@/composables/useIsMobile'

const props = withDefaults(defineProps<{
	modelValue: Date | null,
	showShortcuts?: boolean,
	minDate?: Date | null,
	confirmDisabled?: boolean,
	// Printed on the header plate; the mobile sheet has its own title bar instead.
	title?: string,
}>(), {
	showShortcuts: true,
	minDate: null,
	confirmDisabled: false,
	title: '',
})

const emit = defineEmits<{
	'update:modelValue': [value: Date | null],
	'confirm': [],
}>()

const isMobile = useIsMobile()

const {store: timeFormat} = useTimeFormat()
const summaryFormat = computed(() => timeFormat.value === TIME_FORMAT.HOURS_24 ? 'ddd, ll HH:mm' : 'ddd, ll hh:mm A')

function confirm() {
	if (!props.confirmDisabled) {
		emit('confirm')
	}
}
</script>

<style lang="scss" scoped>
// The picker is a Classic dialog: the dark stone box of StaticPopup with its title on the
// stone header plate. In the mobile sheet the sheet is the frame.
.datepicker-popup {
	position: relative;
	@include wow-dialog;
	color: var(--wow-white);
	inline-size: 548px;
	max-inline-size: calc(100vw - 2rem);

	&--no-shortcuts {
		inline-size: 380px;
	}

	.bottom-sheet & {
		inline-size: 100%;
		max-inline-size: none;
		border: 0;
		border-image: none;
		background: transparent;
	}
}

.datepicker-popup__title {
	inline-size: wow-px(160);
	max-inline-size: 100%;
	margin: 0 auto;
	padding: wow-px(9) .5rem wow-px(8);
	background: url('#{$wow-textures}/ui/dialog-header.png') center / 100% 100% no-repeat;
	text-align: center;
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	line-height: 1.2;
	@include wow-text-gold;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;

	.bottom-sheet & {
		display: none;
	}
}

.datepicker-popup__footer {
	display: flex;
	align-items: center;
	gap: .5rem;
	padding: .5rem .75rem;
	border-block-start: 1px solid rgba(107, 100, 87, .6);

	.bottom-sheet & {
		flex-direction: column;
		align-items: stretch;
		gap: .5rem;
		padding-block-end: 1rem;
	}
}

.datepicker-popup__summary {
	display: flex;
	align-items: center;
	gap: .5rem;
	flex: 1;
	min-inline-size: 0;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	font-size: .9rem;
	@include wow-text-highlight;
	font-variant-numeric: tabular-nums;
}

.datepicker__close-button {
	.bottom-sheet & {
		min-block-size: 44px;
	}
}
</style>
