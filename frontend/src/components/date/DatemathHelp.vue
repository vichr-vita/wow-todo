<template>
	<Card
		class="has-no-shadow how-it-works-modal"
		:title="$t('input.datemathHelp.title')"
	>
		<p>
			{{ $t('input.datemathHelp.intro') }}
		</p>
		<p>
			<i18n-t
				keypath="input.datemathHelp.expression"
				scope="global"
			>
				<span class="datemath-key">now</span>
				<span class="datemath-key">||</span>
			</i18n-t>
		</p>
		<p>
			<i18n-t
				keypath="input.datemathHelp.similar"
				scope="global"
			>
				<BaseButton
					href="https://grafana.com/docs/grafana/latest/dashboards/time-range-controls/"
					target="_blank"
				>
					Grafana
				</BaseButton>
				<BaseButton
					href="https://www.elastic.co/guide/en/elasticsearch/reference/7.3/common-options.html#date-math"
					target="_blank"
				>
					Elasticsearch
				</BaseButton>
			</i18n-t>
		</p>
		<p>{{ $t('misc.forExample') }}</p>
		<ul>
			<li><span class="datemath-key">+1d</span>: {{ $t('input.datemathHelp.add1Day') }}</li>
			<li><span class="datemath-key">-1d</span>: {{ $t('input.datemathHelp.minus1Day') }}</li>
			<li><span class="datemath-key">/d</span>: {{ $t('input.datemathHelp.roundDay') }}</li>
		</ul>
		<h3>{{ $t('input.datemathHelp.supportedUnits') }}</h3>
		<table class="table">
			<tbody>
				<tr>
					<td><span class="datemath-key">s</span></td>
					<td>{{ $t('input.datemathHelp.units.seconds') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">m</span></td>
					<td>{{ $t('input.datemathHelp.units.minutes') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">h</span></td>
					<td>{{ $t('input.datemathHelp.units.hours') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">H</span></td>
					<td>{{ $t('input.datemathHelp.units.hours') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">d</span></td>
					<td>{{ $t('input.datemathHelp.units.days') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">w</span></td>
					<td>{{ $t('input.datemathHelp.units.weeks') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">M</span></td>
					<td>{{ $t('input.datemathHelp.units.months') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">y</span></td>
					<td>{{ $t('input.datemathHelp.units.years') }}</td>
				</tr>
			</tbody>
		</table>

		<h3>{{ $t('input.datemathHelp.someExamples') }}</h3>
		<table class="table">
			<tbody>
				<tr>
					<td><span class="datemath-key">now</span></td>
					<td>{{ $t('input.datemathHelp.examples.now') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">now+24h</span></td>
					<td>{{ $t('input.datemathHelp.examples.in24h') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">now/d</span></td>
					<td>{{ $t('input.datemathHelp.examples.today') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">now/w</span></td>
					<td>{{ $t('input.datemathHelp.examples.beginningOfThisWeek') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">now/w+1w</span></td>
					<td>{{ $t('input.datemathHelp.examples.endOfThisWeek') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">now+30d</span></td>
					<td>{{ $t('input.datemathHelp.examples.in30Days') }}</td>
				</tr>
				<tr>
					<td><span class="datemath-key">{{ exampleDate }}||+1M/d</span></td>
					<td>
						<i18n-t
							keypath="input.datemathHelp.examples.datePlusMonth"
							scope="global"
						>
							<strong>{{ exampleDate }}</strong>
						</i18n-t>
					</td>
				</tr>
			</tbody>
		</table>
	</Card>
</template>

<script lang="ts" setup>
import {computed} from 'vue'
import {useGlobalNow} from '@/composables/useGlobalNow'
import {formatDateShort} from '@/helpers/time/formatDate'

import BaseButton from '@/components/base/BaseButton.vue'

const {now} = useGlobalNow()
const exampleDate = computed(() => formatDateShort(now.value))
</script>

<style scoped lang="scss">
// FIXME: Remove style overwrites
.how-it-works-modal {
	font-size: 1rem;
}

p {
	display: inline-block !important;
}

.base-button {
	display: inline;
}

// What to type prints as a gold keyword, like a slash command in the game's help text.
.datemath-key {
	@include wow-text-gold;
}
</style>
