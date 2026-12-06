<template>
	<td v-tooltip="!dateIsValid(date) ? '' : formatDateLong(date)">
		<time
			v-if="dateIsValid(date)"
			:datetime="formatISO(date)"
		>{{ formatDisplayDate(date) }}</time>
	</td>
</template>

<script setup lang="ts">
// A table cell with a relative date ("in 4 days") and the full date as its tooltip.
// A missing date leaves the cell empty, as Classic lists print nothing in an empty column.
import {dateIsValid, formatISO, formatDateLong, formatDisplayDate} from '@/helpers/time/formatDate'

withDefaults(defineProps<{
	date?: Date | string
}>(), {
	date: '',
})
</script>
