<template>
	<Card
		v-if="configStore.user_deletion_enabled"
		:title="$t('user.deletion.title')"
	>
		<!-- Laid out like the glue screen's character confirm: the question in large white text,
		a gold prompt over a short edit box, then the button. -->
		<div class="deletion-popup">
			<template v-if="deletionScheduledAt !== null">
				<form @submit.prevent="cancelDeletion()">
					<p class="deletion-question">
						{{
							$t('user.deletion.scheduled', {
								date: formatDisplayDate(deletionScheduledAt),
								dateSince: formatDateSince(deletionScheduledAt),
							})
						}}
					</p>
					<FormField
						v-if="isLocalUser"
						id="currentPasswordAccountDelete"
						ref="passwordInput"
						v-model="password"
						class="deletion-password"
						:label="$t('user.deletion.scheduledCancelText')"
						type="password"
						:error="errPasswordRequired ? $t('user.deletion.passwordRequired') : null"
						@keyup="() => errPasswordRequired = password === ''"
					/>
					<p
						v-else
						class="deletion-prompt"
					>
						{{ $t('user.deletion.scheduledCancelButton') }}
					</p>
				</form>

				<XButton
					:loading="loading"
					class="deletion-button"
					@click="cancelDeletion()"
				>
					{{ $t('user.deletion.scheduledCancelConfirm') }}
				</XButton>
			</template>
			<template v-else>
				<p class="deletion-question">
					{{ $t('user.deletion.text1', {name: getDisplayName(authStore.info)}) }}
				</p>
				<p>{{ $t('user.deletion.lost') }}</p>
				<form
					v-if="isLocalUser"
					@submit.prevent="deleteAccount()"
				>
					<FormField
						id="currentPasswordAccountDelete"
						ref="passwordInput"
						v-model="password"
						class="deletion-password"
						:class="{'is-danger': errPasswordRequired}"
						:label="$t('user.deletion.text2')"
						type="password"
						:error="errPasswordRequired ? $t('user.deletion.passwordRequired') : null"
						@keyup="() => errPasswordRequired = password === ''"
					/>
				</form>
				<p
					v-else
					class="deletion-prompt"
				>
					{{ $t('user.deletion.text3') }}
				</p>
				<p class="deletion-courier">
					{{ $t('user.deletion.courier') }}
				</p>

				<XButton
					:loading="loading"
					class="deletion-button is-danger"
					@click="deleteAccount()"
				>
					{{ $t('user.deletion.confirm') }}
				</XButton>
			</template>
		</div>
	</Card>
</template>

<script setup lang="ts">
import {ref, computed} from 'vue'
import {useI18n} from 'vue-i18n'

import {useRequestDeletionMutation, useCancelDeletionMutation} from '@/client/queries/accountDeletion'
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import {formatDateSince, formatDisplayDate} from '@/helpers/time/formatDate'
import {useTitle} from '@/composables/useTitle'
import {useAuthStore} from '@/stores/auth'
import {useConfigStore} from '@/stores/config'
import {AUTH_TYPES} from '@/constants/auth'
import FormField from '@/components/input/FormField.vue'
import {getDisplayName} from '@/helpers/user'

defineOptions({name: 'UserSettingsDeletion'})

const {t} = useI18n({useScope: 'global'})
useTitle(() => `${t('user.deletion.title')} - ${t('user.settings.title')}`)

const requestMutation = useRequestDeletionMutation()
const cancelMutation = useCancelDeletionMutation()
const loading = computed(() => requestMutation.isPending.value || cancelMutation.isPending.value)
const password = ref('')
const errPasswordRequired = ref(false)

const authStore = useAuthStore()
const configStore = useConfigStore()

const deletionScheduledAt = computed(() => parseDateOrNull(authStore.info?.deletion_scheduled_at))

const isLocalUser = computed(() => authStore.info?.is_local_user)

const passwordInput = ref()

async function deleteAccount() {
	if (isLocalUser.value && password.value === '') {
		errPasswordRequired.value = true
		passwordInput.value?.focus()
		return
	}

	try {
		await requestMutation.mutateAsync(password.value)
	} catch {
		return
	}
	password.value = ''
}

async function cancelDeletion() {
	if (isLocalUser.value && password.value === '') {
		errPasswordRequired.value = true
		passwordInput.value?.focus()
		return
	}

	try {
		await cancelMutation.mutateAsync({
			id: authStore.session?.id ?? 0,
			type: authStore.session?.type ?? AUTH_TYPES.USER,
			password: password.value,
		})
	} catch {
		return
	}
	password.value = ''
}
</script>

<style lang="scss" scoped>
.deletion-popup {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: wow-px(8);
	max-inline-size: wow-px(420);
	margin: wow-px(24) auto;
	text-align: center;

	p {
		margin: 0;
	}
}

.deletion-question {
	color: var(--wow-white);
	font-size: 1.4rem;
	line-height: 1.3;
	overflow-wrap: anywhere;
}

.deletion-prompt {
	@include wow-text-gold;
}

// The gold prompt centered over a short edit box, as in the confirm popup.
.deletion-password {
	inline-size: min(100%, #{wow-px(240)});
	margin-block-start: wow-px(10);

	:deep(.label) {
		text-align: center;
	}
}

.deletion-courier {
	color: var(--wow-gray);
	font-size: .85rem;
}

.deletion-button {
	margin-block-start: wow-px(10);
}
</style>
