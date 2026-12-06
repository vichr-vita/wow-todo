<template>
	<!-- The guild's own details in a second frame under the roster, with the same title
	     plate, as option rows like the Guild Control frame. Its corner button rolls it up
	     like the guild info pane. -->
	<QuestLogFrame
		class="guild-info"
		:title="$t('team.edit.info')"
		portrait="/wow/textures/icons/inv_misc_note_01.png"
		:close-to="null"
	>
		<form
			:id="formId"
			class="wow-option-rows"
			@submit.prevent="save()"
		>
			<FormField
				id="teamtext"
				v-model="teamDraft.name"
				:label="$t('team.attributes.name')"
				:disabled="membersLoading"
				:loading="membersLoading"
				type="text"
				:error="showErrorTeamnameRequired && teamDraft.name === '' ? $t('team.attributes.nameRequired') : null"
			/>
			<FormField
				v-if="configStore.public_teams_enabled"
				:label="$t('team.attributes.isPublic')"
			>
				<FancyCheckbox
					v-model="teamDraft.is_public"
					:disabled="membersLoading || undefined"
					:class="{ 'disabled': loading }"
				>
					{{ $t('team.attributes.isPublicDescription') }}
				</FancyCheckbox>
			</FormField>
			<FormField :label="$t('team.attributes.description')">
				<Editor
					id="teamdescription"
					v-model="teamDraft.description"
					class="wow-note-box"
					:class="{ disabled: loading }"
					:disabled="loading"
				/>
			</FormField>
		</form>

		<!-- Disband at the left, Save at the right, like the guild control buttons. -->
		<template #footer>
			<XButton
				:loading="loading"
				@click="emit('delete')"
			>
				{{ $t('team.edit.delete.header') }}
			</XButton>
			<XButton
				class="is-end"
				:loading="loading"
				type="submit"
				:form="formId"
			>
				{{ $t('misc.save') }}
			</XButton>
		</template>
	</QuestLogFrame>
</template>

<script lang="ts" setup>
import {ref, useId} from 'vue'
import Editor from '@/components/input/AsyncEditor'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import FormField from '@/components/input/FormField.vue'
import QuestLogFrame from '@/components/misc/QuestLogFrame.vue'
import {createTeamDraft} from '@/client/queries/teams'
import {useConfigStore} from '@/stores/config'
import type {Team, TeamWritable} from '@/client/generated'

const props = defineProps<{
	team: Team
	loading: boolean
	membersLoading: boolean
}>()

const emit = defineEmits<{
	save: [team: Required<TeamWritable>]
	delete: []
}>()

const configStore = useConfigStore()
const formId = useId()
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- seeded once so refetches keep the draft; parent keys on team id
const teamDraft = ref(createTeamDraft(props.team))
const showErrorTeamnameRequired = ref(false)

function save() {
	showErrorTeamnameRequired.value = teamDraft.value.name === ''
	if (showErrorTeamnameRequired.value) return
	emit('save', teamDraft.value)
}
</script>

<style lang="scss" scoped>
.guild-info {
	margin-block-end: 0;
}
</style>
