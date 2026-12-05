<template>
	<div class="login">
		<GlueDialog
			v-if="confirmedEmailSuccess"
			variant="success"
			@close="confirmedEmailSuccess = false"
		>
			{{ $t('user.auth.confirmEmailSuccess') }}
		</GlueDialog>
		<GlueDialog
			v-if="errorMessage"
			@close="errorMessage = ''"
		>
			{{ errorMessage }}
		</GlueDialog>

		<DesktopLogin v-if="isDesktop" />

		<form
			v-if="!isDesktop && (localAuthEnabled || ldapAuthEnabled)"
			id="loginform"
			class="login-form"
			@submit.prevent="submit"
		>
			<FormField
				id="username"
				ref="usernameRef"
				v-focus
				:label="$t('user.auth.usernameEmail')"
				name="username"
				:placeholder="$t('user.auth.usernamePlaceholder')"
				required
				type="text"
				autocomplete="username"
				:error="usernameValid ? null : $t('user.auth.usernameRequired')"
				@keyup.enter="submit"
				@focusout="validateUsernameField()"
			/>
			<div class="field">
				<label
					class="label"
					for="password"
				>{{ $t('user.auth.password') }}</label>
				<Password
					v-model="password"
					:validate-initially="validatePasswordInitially"
					:validate-min-length="false"
					@submit="submit"
				/>
			</div>
			<FormField
				v-if="needsTotpPasscode"
				id="totpPasscode"
				ref="totpPasscode"
				v-focus
				:label="$t('user.auth.totpTitle')"
				autocomplete="one-time-code"
				:placeholder="$t('user.auth.totpPlaceholder')"
				required
				type="text"
				inputmode="numeric"
				@keyup.enter="submit"
			/>

			<XButton
				class="login-button"
				:loading="isLoading"
				@click="submit"
			>
				{{ $t('user.auth.login') }}
			</XButton>

			<FormCheckbox
				v-model="rememberMe"
				class="remember-me"
				:label="$t('user.auth.remember')"
			/>
		</form>

		<div
			v-if="!isDesktop && hasOpenIdProviders"
			class="openid-providers"
		>
			<XButton
				v-for="(p, k) in openidConnect.providers"
				:key="k"
				variant="secondary"
				@click="redirectToProvider(p)"
			>
				{{ $t('user.auth.loginWith', {provider: p.name}) }}
			</XButton>
		</div>

		<!-- The account buttons down the left edge of the game's login screen. -->
		<nav
			v-if="!isDesktop && (registrationEnabled || localAuthEnabled)"
			class="account-buttons"
		>
			<XButton
				v-if="registrationEnabled"
				:to="{ name: 'user.register' }"
				variant="secondary"
			>
				{{ $t('user.auth.createAccount') }}
			</XButton>
			<XButton
				v-if="localAuthEnabled"
				:to="{ name: 'user.password-reset.request' }"
				variant="secondary"
			>
				{{ $t('user.auth.forgotPassword') }}
			</XButton>
		</nav>
	</div>
</template>

<script setup lang="ts">
import type {VikunjaErrorModel} from '@/client/generated'
import {computed, onBeforeMount, ref} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRoute, useRouter} from 'vue-router'
import {useDebounceFn} from '@vueuse/core'

import GlueDialog from '@/components/user/GlueDialog.vue'
import Password from '@/components/input/Password.vue'
import FormField from '@/components/input/FormField.vue'
import FormCheckbox from '@/components/input/FormCheckbox.vue'
import DesktopLogin from '@/views/user/DesktopLogin.vue'

import {getErrorText} from '@/message'
import {playSound} from '@/helpers/wowSound'
import {getAutoRedirectProvider, redirectToProvider} from '@/helpers/redirectToProvider'
import {useRedirectToLastVisited} from '@/composables/useRedirectToLastVisited'
import {isDesktopApp} from '@/helpers/desktopAuth'
import {REDIRECT_HASH_PREFIX} from '@/constants/redirectHash'
import {ERROR_CODE_TOTP_REQUIRED} from '@/constants/auth'

import {useAuthStore, JUST_LOGGED_OUT_KEY} from '@/stores/auth'
import {useConfigStore} from '@/stores/config'

import {useTitle} from '@/composables/useTitle'

const {t} = useI18n({useScope: 'global'})
useTitle(() => t('user.auth.login'))

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const configStore = useConfigStore()
const {redirectIfSaved} = useRedirectToLastVisited()

const registrationEnabled = computed(() => configStore.auth.local.registration_enabled)
const localAuthEnabled = computed(() => configStore.auth.local.enabled)
const ldapAuthEnabled = computed(() => configStore.auth.ldap.enabled)

const openidConnect = computed(() => configStore.auth.openid_connect)
const hasOpenIdProviders = computed(() => openidConnect.value.enabled && openidConnect.value.providers?.length > 0)

const isLoading = computed(() => authStore.isLoading)
const isDesktop = isDesktopApp()

const confirmedEmailSuccess = ref(false)
const errorMessage = ref('')
const password = ref('')
const validatePasswordInitially = ref(false)
const rememberMe = ref(false)

const authenticated = computed(() => authStore.authenticated)

onBeforeMount(() => {
	authStore.verifyEmail().then((confirmed) => {
		confirmedEmailSuccess.value = confirmed
	}).catch((e: Error) => {
		errorMessage.value = e.message
	})

	// Check if the user is already logged in, if so, redirect them to the homepage.
	// We intentionally use router.push here instead of redirectIfSaved() because
	// this hook also fires when Login.vue re-mounts inside the authenticated layout
	// after a successful login. Using redirectIfSaved() here would clear the saved
	// route before the submit() handler gets a chance to use it.
	if (authenticated.value) {
		router.push({name: 'home'})
		return
	}

	// Consumed on read so the next visit to the login page can auto-redirect again.
	const justLoggedOut = sessionStorage.getItem(JUST_LOGGED_OUT_KEY) !== null
	if (justLoggedOut) {
		sessionStorage.removeItem(JUST_LOGGED_OUT_KEY)
	}

	const autoRedirectProvider = getAutoRedirectProvider({
		localAuthEnabled: localAuthEnabled.value,
		ldapAuthEnabled: ldapAuthEnabled.value,
		openIdEnabled: openidConnect.value.enabled,
		providers: openidConnect.value.providers ?? [],
		isDesktopApp: isDesktop,
		justLoggedOut,
		hasCopyableRedirect: route.hash.startsWith(REDIRECT_HASH_PREFIX),
	})
	if (autoRedirectProvider) {
		redirectToProvider(autoRedirectProvider)
	}
})

const usernameValid = ref(true)
const usernameRef = ref<HTMLInputElement | null>(null)
const validateUsernameField = useDebounceFn(() => {
	usernameValid.value = usernameRef.value?.value !== ''
}, 100)


const needsTotpPasscode = computed(() => authStore.needsTotpPasscode)
const totpPasscode = ref<HTMLInputElement | null>(null)

async function submit() {
	errorMessage.value = ''
	// Some browsers prevent Vue bindings from working with autofilled values.
	// To work around this, we're manually getting the values here instead of relying on vue bindings.
	// For more info, see https://kolaente.dev/vikunja/frontend/issues/78
	const credentials: Parameters<typeof authStore.login>[0] = {
		username: usernameRef.value?.value,
		password: password.value,
		longToken: rememberMe.value,
	}

	if (credentials.username === '' || credentials.password === '') {
		// Trigger the validation error messages
		validateUsernameField()
		validatePasswordInitially.value = true
		return
	}

	if (needsTotpPasscode.value) {
		credentials.totpPasscode = totpPasscode.value?.value
	}

	try {
		await authStore.login(credentials)
		authStore.setNeedsTotpPasscode(false)
		playSound('enter-world')

		redirectIfSaved()
	} catch (e) {
		if ((e as VikunjaErrorModel)?.code === ERROR_CODE_TOTP_REQUIRED && !credentials.totpPasscode) {
			return
		}

		errorMessage.value = getErrorText(e)
		playSound('error')
	}
}
</script>

<style lang="scss" scoped>
// Classic login: the fields stacked in the middle of the screen, Log In below them,
// the account buttons and "remember" check box down the left edge.
.login-form {
	display: flex;
	flex-direction: column;
	align-items: stretch;

	:deep(.field) {
		margin-block-end: wow-px(14);
	}
}

.login-button {
	align-self: center;
	margin-block-start: wow-px(14);
}

.remember-me {
	margin-block-start: wow-px(14);
	align-self: center;
	text-shadow: 1px 1px 0 #000000, 0 0 wow-px(4) #000000;
	@include wow-text-gold;
}

.openid-providers {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: wow-px(6);
	margin-block-start: wow-px(14);
}

.account-buttons {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: wow-px(6);
	margin-block-start: wow-px(24);

	.button {
		min-inline-size: wow-px(170);
	}
}

// On a wide screen they sit along the bottom left edge, like the game's.
@media screen and (min-width: $tablet) {
	.account-buttons {
		position: absolute;
		inset-inline-start: wow-px(18);
		inset-block-end: wow-px(90);
		margin: 0;
		align-items: stretch;
	}

	.login-form .remember-me {
		position: absolute;
		inset-inline-start: wow-px(22);
		inset-block-end: wow-px(56);
		margin: 0;
	}
}
</style>
