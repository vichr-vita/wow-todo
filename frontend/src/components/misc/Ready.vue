<template>
	<!-- This is a workaround to get the sw to "see" the to-be-cached version of the offline background image -->
	<div
		class="offline"
		style="height: 0;width: 0;"
	/>
	<div
		v-if="!online"
		class="app offline"
	>
		<div class="offline-message">
			<h1 class="title">
				{{ $t('offline.title') }}
			</h1>
			<p>{{ $t('offline.text') }}</p>
		</div>
	</div>
	<template v-else-if="baseStore.ready">
		<slot />
	</template>
	<section v-else-if="baseStore.error !== ''">
		<NoAuthWrapper>
			<Message
				v-if="baseStore.error === ERROR_RATE_LIMITED"
				variant="danger"
				class="mbe-4"
			>
				{{ $t('ready.rateLimited') }}
			</Message>
			<template v-else>
				<p v-if="baseStore.error === ERROR_NO_API_URL">
					{{ $t('ready.noApiUrlConfigured') }}
				</p>
				<Message
					v-else
					variant="danger"
					class="mbe-4"
				>
					<p>
						{{ $t('ready.errorOccured') }}<br>
						{{ baseStore.error }}
					</p>
					<p>
						{{ $t('ready.checkApiUrl') }}
					</p>
				</Message>
				<ApiConfig
					:configure-open="true"
					@foundApi="baseStore.loadApp()"
				/>
			</template>
		</NoAuthWrapper>
	</section>
	<CustomTransition name="fade">
		<section
			v-if="baseStore.loading"
			class="vikunja-loading"
		>
			<Logo class="logo" />
			<p class="loading-text">
				<span class="hourglass" />
				{{ $t('ready.loading') }}
			</p>
		</section>
	</CustomTransition>
</template>

<script lang="ts" setup>
import Logo from '@/components/home/Logo.vue'
import ApiConfig from '@/components/misc/ApiConfig.vue'
import Message from '@/components/misc/Message.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'
import NoAuthWrapper from '@/components/misc/NoAuthWrapper.vue'

import {ERROR_NO_API_URL} from '@/helpers/checkAndSetApiUrl'

import {useOnline} from '@/composables/useOnline'
import {ERROR_RATE_LIMITED, useBaseStore} from '@/stores/base'

const online = useOnline()
const baseStore = useBaseStore()
</script>

<style lang="scss" scoped>
// stylelint-disable no-invalid-position-declaration

// Booting the app is the game's loading screen: a painting, the logo and a still hourglass.
.vikunja-loading {
	display: flex;
	justify-content: space-between;
	align-items: center;
	block-size: 100vh;
	inline-size: 100vw;
	flex-direction: column;
	position: fixed;
	inset: 0;
	padding: wow-px(24) 1rem wow-px(40);
	background:
		linear-gradient(to top, rgba(0, 0, 0, .8), transparent 30%),
		url('/wow/backgrounds/dalaran.jpg') center / max(100%, calc(100vh * 2.7)) auto no-repeat,
		#000000;
	z-index: 99;
}

.logo {
	inline-size: wow-px(300);
	max-inline-size: 90vw;

	:deep(img) {
		inline-size: 100%;
	}
}

.loading-text {
	display: flex;
	align-items: center;
	gap: .5rem;
	@include wow-text-gold;
	font-size: 1.1rem;
}

.hourglass {
	inline-size: 1.25rem;
	block-size: 1.25rem;
	background: url('#{$wow-textures}/common/mini-hourglass.png') center / contain no-repeat;
}

.offline {
	background: #000000 url('/wow/backgrounds/ruinsoflordaeron.jpg') no-repeat center / max(100%, calc(100vh * 2.7)) auto;
	block-size: 100vh;
}

.offline-message {
	text-align: center;
	position: absolute;
	inline-size: 100vw;
	inset-block-end: 5vh;
	color: var(--wow-white);
	text-shadow: 1px 1px 0 #000000;
	padding: 0 1rem;
}

.title {
	@include wow-text-gold;
	text-align: center;
	font-weight: 400 !important;
	font-size: 1.5rem;
}
</style>
