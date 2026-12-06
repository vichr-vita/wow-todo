<template>
	<div>
		<!-- Classic's glue popup for the result. A sent letter and an unknown account read the same,
		so the screen never tells whether an account exists. -->
		<GlueDialog
			v-if="isSent"
			variant="info"
			@close="router.push({name: 'user.login'})"
		>
			{{ $t('user.auth.resetPasswordSuccess') }}
		</GlueDialog>
		<GlueDialog
			v-if="errorMsg"
			@close="errorMsg = ''"
		>
			{{ errorMsg }}
		</GlueDialog>
		<form @submit.prevent="requestPasswordReset">
			<FormField
				id="email"
				v-model="email"
				v-focus
				:label="$t('user.auth.email')"
				name="email"
				required
				type="email"
				autocomplete="email"
			/>

			<div class="glue-buttons">
				<XButton
					type="submit"
					:loading="passwordResetMutation.isPending.value"
				>
					{{ $t('user.auth.resetPasswordAction') }}
				</XButton>
				<XButton
					:to="{ name: 'user.login' }"
					variant="secondary"
				>
					{{ $t('user.auth.login') }}
				</XButton>
			</div>
		</form>
	</div>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {useRouter} from 'vue-router'

import {useRequestPasswordResetMutation} from '@/client/queries/passwords'
import {isRequestContextAbort} from '@/client/requestContext'
import GlueDialog from '@/components/user/GlueDialog.vue'
import {getErrorText} from '@/message'
import FormField from '@/components/input/FormField.vue'
import {playSound} from '@/helpers/wowSound'
import {ERROR_CODE_ACCOUNT_DISABLED, ERROR_CODE_ACCOUNT_LOCKED, ERROR_CODE_USER_DOES_NOT_EXIST} from '@/constants/auth'

// Errors that would tell whether an account exists. They read as a sent letter.
const ACCOUNT_ERROR_CODES: readonly unknown[] = [ERROR_CODE_USER_DOES_NOT_EXIST, ERROR_CODE_ACCOUNT_DISABLED, ERROR_CODE_ACCOUNT_LOCKED]

const router = useRouter()
const passwordResetMutation = useRequestPasswordResetMutation()
const email = ref('')
const errorMsg = ref('')
const isSent = ref(false)

async function requestPasswordReset() {
	errorMsg.value = ''
	try {
		await passwordResetMutation.mutateAsync({email: email.value})
		isSent.value = true
	} catch (e) {
		if (isRequestContextAbort(e)) return
		if (ACCOUNT_ERROR_CODES.includes((e as {code?: unknown} | null)?.code)) {
			isSent.value = true
			return
		}
		playSound('error')
		errorMsg.value = getErrorText(e)
	}
}
</script>
