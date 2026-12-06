<template>
	<div
		class="loader-container guild-page"
		:class="{ 'is-loading': showTeamLoading }"
	>
		<QuestLogFrame
			:title="team?.name ?? ''"
			heading-level="h1"
			portrait="/wow/textures/icons/inv_misc_tabardpvp_01.png"
		>
			<template #controls>
				<span class="member-count">
					<span class="member-count__label">{{ $t('team.edit.members') }}:</span>
					{{ sortedMembers.length }}
				</span>
			</template>

			<table class="roster">
				<thead>
					<tr>
						<th scope="col">
							{{ $t('team.attributes.memberName') }}
						</th>
						<th scope="col">
							{{ $t('team.attributes.rank') }}
						</th>
						<th
							v-if="userIsAdmin"
							scope="col"
						>
							<span class="is-sr-only">{{ $t('misc.actions') }}</span>
						</th>
					</tr>
				</thead>
				<tbody>
					<tr
						v-for="m in sortedMembers"
						:key="m.id"
					>
						<td class="member-name">
							{{ getDisplayName(m) }}
						</td>
						<td class="rank">
							{{ m.admin ? $t('team.attributes.admin') : $t('team.attributes.member') }}
							<span
								v-if="m.id === userInfo?.id"
								class="is-you"
							>({{ $t('team.edit.you') }})</span>
						</td>
						<td
							v-if="userIsAdmin"
							class="actions"
						>
							<template v-if="m.id !== userInfo?.id">
								<BaseButton
									class="member-action"
									:disabled="membersLoading"
									data-sound="click"
									@click="() => toggleUserType(m)"
								>
									{{ m.admin ? $t('team.edit.makeMember') : $t('team.edit.makeAdmin') }}
								</BaseButton>
								<BaseButton
									class="member-action"
									:disabled="membersLoading"
									:aria-label="`${$t('team.edit.deleteUser.header')}: ${getDisplayName(m)}`"
									data-sound="click"
									@click="() => {memberToDelete = m; showUserDeleteModal = true}"
								>
									{{ $t('team.edit.remove') }}
								</BaseButton>
							</template>
						</td>
					</tr>
				</tbody>
			</table>

			<form
				v-if="userIsAdmin && !team?.external_id"
				class="add-member"
				@submit.prevent="addUser"
			>
				<Multiselect
					v-model="newMember"
					class="add-member__search"
					:loading="usersLoading"
					:placeholder="$t('team.edit.search')"
					:search-results="foundUsers"
					label="username"
					@search="findUser"
				>
					<template #searchResult="{option: user}">
						{{ getDisplayName(user) }}
					</template>
				</Multiselect>
				<XButton @click="addUser">
					{{ $t('team.edit.addUser') }}
				</XButton>
				<p
					v-if="showMustSelectUserError"
					class="help is-danger"
				>
					{{ $t('team.edit.mustSelectUser') }}
				</p>
			</form>

			<template
				v-if="team && !team.external_id"
				#footer
			>
				<XButton
					class="is-end"
					@click="showLeaveModal = true"
				>
					{{ $t('team.edit.leave.title') }}
				</XButton>
			</template>
		</QuestLogFrame>

		<EditTeamForm
			v-if="team && userIsAdmin && !team.external_id"
			:key="team.id"
			:team="team"
			:loading="teamLoading"
			:members-loading="membersLoading"
			@save="save"
			@delete="showDeleteModal = true"
		/>

		<!-- Leave team modal -->
		<Modal
			v-if="showLeaveModal"
			@close="showLeaveModal = false"
			@submit="leave()"
		>
			<template #header>
				<span>{{ $t('team.edit.leave.title') }}</span>
			</template>

			<template #text>
				<p>
					{{ $t('team.edit.leave.text1') }}<br>
					{{ $t('team.edit.leave.text2') }}
				</p>
				<ProjectAccessCleanupList
					:intro="$t('team.edit.leave.cleanupText')"
					perspective="self"
				/>
			</template>
		</Modal>

		<!-- Team delete modal -->
		<Modal
			:enabled="showDeleteModal"
			@close="showDeleteModal = false"
			@submit="deleteTeam()"
		>
			<template #header>
				<span>{{ $t('team.edit.delete.header') }}</span>
			</template>

			<template #text>
				<p>
					{{ $t('team.edit.delete.text1') }}<br>
					{{ $t('team.edit.delete.text2') }}
				</p>
				<ProjectAccessCleanupList :intro="$t('team.edit.delete.cleanupText')" />
			</template>
		</Modal>

		<!-- User delete modal -->
		<Modal
			:enabled="showUserDeleteModal"
			@close="showUserDeleteModal = false"
			@submit="deleteMember()"
		>
			<template #header>
				<span>{{ $t('team.edit.deleteUser.header') }}</span>
			</template>

			<template #text>
				<p>
					{{ $t('team.edit.deleteUser.text1') }}<br>
					{{ $t('team.edit.deleteUser.text2') }}
				</p>
				<ProjectAccessCleanupList :intro="$t('team.edit.deleteUser.cleanupText')" />
			</template>
		</Modal>
	</div>
</template>

<script lang="ts" setup>
import {computed, ref} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRoute, useRouter} from 'vue-router'
import BaseButton from '@/components/base/BaseButton.vue'
import Multiselect from '@/components/input/Multiselect.vue'
import ProjectAccessCleanupList from '@/components/sharing/ProjectAccessCleanupList.vue'
import EditTeamForm from '@/components/teams/EditTeamForm.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import {getDisplayName} from '@/helpers/user'
import {useUpdateTeamMutation, useDeleteTeamMutation, useAddTeamMemberMutation, useRemoveTeamMemberMutation, useLeaveTeamMutation, useToggleTeamMemberAdminMutation} from '@/client/queries/teams'
import {useTeam} from '@/composables/useTeams'
import {useUserSearch} from '@/composables/useUserSearch'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {PERMISSIONS} from '@/constants/permissions'
import {useTitle} from '@/composables/useTitle'
import {useAuthStore} from '@/stores/auth'
import type {User as ApiUser, TeamUser, TeamWritable} from '@/client/generated'

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()
const {t} = useI18n({useScope: 'global'})
const teamId = computed(() => Number(route.params.id))
const {data: team, isFetching} = useTeam(teamId)

const userIsAdmin = computed(() => (team.value?.max_permission ?? PERMISSIONS.READ) === PERMISSIONS.ADMIN)
const userInfo = computed(() => authStore.info)
const sortedMembers = computed(() => [...(team.value?.members ?? [])].sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b), undefined, {sensitivity: 'base'})))
const updateMutation = useUpdateTeamMutation()
const deleteMutation = useDeleteTeamMutation()
const addMemberMutation = useAddTeamMemberMutation()
const removeMemberMutation = useRemoveTeamMemberMutation()
const leaveMutation = useLeaveTeamMutation()
const toggleAdminMutation = useToggleTeamMemberAdminMutation()
const teamLoading = computed(() => isFetching.value || updateMutation.isPending.value || deleteMutation.isPending.value)
const showTeamLoading = useDelayedLoading(teamLoading)
const membersLoading = computed(() => addMemberMutation.isPending.value || removeMemberMutation.isPending.value || toggleAdminMutation.isPending.value)
const userSearch = ref('')
const {users: userResults, isFetching: usersLoading} = useUserSearch(userSearch)
const foundUsers = computed(() => userResults.value.filter(u => u.id !== userInfo.value?.id && !team.value?.members?.some(member => member.id === u.id)))
const memberToDelete = ref<TeamUser>()
const newMember = ref<ApiUser | null>(null)
const showDeleteModal = ref(false)
const showUserDeleteModal = ref(false)
const showLeaveModal = ref(false)
const showMustSelectUserError = ref(false)
const title = computed(() => t('team.edit.title', {team: team.value?.name ?? ''}))
useTitle(title)

function save(draft: Required<TeamWritable>) {
	updateMutation.mutate({id: teamId.value, team: draft})
}

async function deleteTeam() {
	try {
		await deleteMutation.mutateAsync(teamId.value)
	} catch {
		return
	} finally {
		showDeleteModal.value = false
	}
	await router.push({name: 'teams.index'})
}

function deleteMember() {
	if (!memberToDelete.value?.username) return
	removeMemberMutation.mutate({teamId: teamId.value, username: memberToDelete.value.username}, {
		onSettled: () => {
			showUserDeleteModal.value = false
		},
	})
}

async function addUser() {
	showMustSelectUserError.value = !newMember.value?.username
	if (!newMember.value?.username) return
	try {
		await addMemberMutation.mutateAsync({teamId: teamId.value, username: newMember.value.username})
	} catch {
		return
	}
	newMember.value = null
	userSearch.value = ''
}

function toggleUserType(member: TeamUser) {
	if (!member.username) return
	toggleAdminMutation.mutate({teamId: teamId.value, username: member.username})
}

function findUser(query: string) {
	userSearch.value = query
}

async function leave() {
	if (!userInfo.value?.username) return
	try {
		await leaveMutation.mutateAsync({teamId: teamId.value, username: userInfo.value.username})
	} catch {
		return
	} finally {
		showLeaveModal.value = false
	}
	await router.push({name: 'home'})
}
</script>

<style lang="scss" scoped>
.guild-page {
	margin-inline: auto;
	max-inline-size: 48rem;
}

.member-count {
	@include wow-tooltip;
	@include wow-text-highlight;
	padding: 0 .5rem;
	line-height: 1.6;
	white-space: nowrap;
}

.member-count__label {
	color: var(--wow-gold);
}

.member-name {
	color: var(--wow-white);
	overflow-wrap: anywhere;
}

.rank {
	white-space: nowrap;
}

.is-you {
	margin-inline-start: .25rem;
	color: var(--wow-green);
}

// Promote and Remove are small gold words at the end of the row, like Edit in the Tags
// roster; they stack on a phone rather than widen the row.
.actions {
	inline-size: 1%;
	text-align: end;
	white-space: nowrap;

	@media screen and (max-width: $tablet) {
		white-space: normal;
	}
}

.member-action {
	display: inline-block;
	color: var(--wow-gold);
	font-size: .85em;
	white-space: nowrap;

	& + & {
		margin-inline-start: wow-px(10);
	}

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
	}

	&:disabled {
		color: var(--wow-gray);
	}
}

.roster td {
	padding-block: wow-px(2);
}

// The "Add Member" edit box with its button, below the roster.
.add-member {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: .5rem;
	margin-block-start: 1rem;

	.help {
		flex-basis: 100%;
	}
}

// One glue edit box holds the search and its picked adventurer.
.add-member__search {
	flex: 1 1 12rem;

	:deep(.input-wrapper) {
		@include wow-edit-box;
	}

	:deep(.input-wrapper .input) {
		border: 0;
		border-image: none;
		background: none;
		box-shadow: none;
	}
}
</style>
