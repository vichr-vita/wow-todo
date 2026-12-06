<template>
	<div
		class="loader-container guild-list"
		:class="{ 'is-loading': loading}"
	>
		<QuestLogFrame
			:title="$t('team.title')"
			heading-level="h1"
			portrait="/wow/textures/icons/inv_misc_tabardpvp_01.png"
		>
			<table
				v-if="teams.length > 0"
				class="roster guild-roster"
			>
				<thead>
					<tr>
						<th scope="col">
							{{ $t('team.attributes.name') }}
						</th>
						<th
							scope="col"
							class="roster__count"
						>
							{{ $t('team.edit.members') }}
						</th>
					</tr>
				</thead>
				<tbody>
					<tr
						v-for="team in teams"
						:key="team.id"
					>
						<td>
							<RouterLink
								class="roster__link"
								:to="{name: 'teams.edit', params: {id: team.id}}"
							>
								{{ team.name }}
							</RouterLink>
						</td>
						<td class="roster__count">
							{{ team.members?.length ?? '' }}
						</td>
					</tr>
				</tbody>
			</table>
			<p
				v-if="teams.length > 0"
				class="guilds-found"
			>
				{{ $t('team.found', {count: guildCount}, guildCount) }}
			</p>
			<p
				v-else-if="!isFetching"
				class="no-guilds"
			>
				{{ $t('team.noTeams') }}
			</p>
			<Pagination
				:total-pages="totalPages"
				:current-page="page"
			/>

			<template #footer>
				<XButton
					:to="{name:'teams.create'}"
				>
					{{ $t('team.create.title') }}
				</XButton>
			</template>
		</QuestLogFrame>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import { useI18n } from 'vue-i18n'
import {useRouteQuery} from '@vueuse/router'

import Pagination from '@/components/misc/Pagination.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import {normalizePageNumber} from '@/client/queries/pagination'
import {useClampedPage} from '@/composables/useClampedPage'
import {useTeamsPage} from '@/composables/useTeams'
import { useTitle } from '@/composables/useTitle'
import {useDelayedLoading} from '@/composables/useDelayedLoading'

const { t } = useI18n({useScope: 'global'})
useTitle(() => t('team.title'))

const page = useRouteQuery('page', '1', {transform: normalizePageNumber})
const teamsPage = useTeamsPage(page)
const {teams, totalPages, isFetching} = teamsPage
useClampedPage(page, teamsPage)
const guildCount = computed(() => teamsPage.data.value?.total || teams.value.length)
const loading = useDelayedLoading(isFetching)
</script>

<style lang="scss" scoped>
.guild-list {
	margin-inline: auto;
	max-inline-size: 48rem;
}

// Compact rows with the member count centred, and the "N Guilds" line in gold under the
// list, as in the Who list.
.guild-roster {
	td {
		padding-block: wow-px(1);
	}

	.roster__count {
		inline-size: 1%;
		text-align: center;
		white-space: nowrap;
	}
}

.guilds-found {
	@include wow-text-gold;
	margin-block-start: wow-px(10);
	font-size: .85em;
	text-align: center;
}

.no-guilds {
	padding-block: wow-px(24);
	color: var(--wow-white);
	text-align: center;
	text-shadow: 1px 1px 0 #000000;
}
</style>
