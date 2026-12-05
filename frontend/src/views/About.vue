<!--
	The About frame from the Main Menu: an options dialog with the title plate, the logo,
	the client's version line and the credits line in small grey print, as the game's
	login screen prints them, and one Okay button.
-->
<template>
	<CreateEdit
		:title="$t('about.title')"
		:has-primary-action="false"
	>
		<div class="about">
			<Logo class="about__logo" />
			<p class="about__version">
				{{ $t('misc.versionLine', {version: apiVersion.replace(/^v/, '')}) }}
			</p>
			<p
				v-if="showInterfaceVersion"
				class="about__small"
			>
				{{ $t('about.frontendVersion', {version: frontendVersion}) }}
			</p>
			<p
				v-if="proActive"
				class="about__small"
			>
				{{ $t('about.proActive') }}
			</p>
			<BaseButton
				class="about__credits"
				:href="`${POWERED_BY}&utm_medium=about`"
				target="_blank"
			>
				{{ $t('about.credits') }}
			</BaseButton>
		</div>
		<template #footer>
			<XButton
				variant="primary"
				autofocus
				data-sound="window-close"
				@click="goBack()"
			>
				{{ $t('misc.okay') }}
			</XButton>
		</template>
	</CreateEdit>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import {VERSION as frontendVersion} from '@/version.json'

import BaseButton from '@/components/base/BaseButton.vue'
import CreateEdit from '@/components/misc/CreateEdit.vue'
import Logo from '@/components/home/Logo.vue'
import {POWERED_BY} from '@/urls'
import {useConfigStore} from '@/stores/config'
import {useGoBack} from '@/composables/useGoBack'

const configStore = useConfigStore()
const goBack = useGoBack()
const apiVersion = computed(() => configStore.version)
// A development build has no interface version of its own; a release that differs
// from the server's gets a second line.
const showInterfaceVersion = computed(() => frontendVersion !== 'dev' && frontendVersion !== apiVersion.value)
const proActive = computed(() => configStore.enabled_pro_features.length > 0)
</script>

<style lang="scss" scoped>
.about {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: wow-px(6);
	text-align: center;

	p {
		margin: 0;
	}
}

.about__logo {
	inline-size: min(14rem, 70%);
	margin-block-end: wow-px(6);
}

.about__version {
	@include wow-text-highlight;
}

// The login screen's version and copyright print: small and grey.
.about__small,
.about__credits {
	color: var(--wow-gray);
	font-size: .8rem;
	text-shadow: 1px 1px 0 #000000;
}

.about__credits {
	margin-block-start: wow-px(6);

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
		text-decoration: underline;
	}

	// Underlined white print instead of the boxed focus ring, like a hovered link in chat.
	&:focus-visible {
		box-shadow: none;
	}
}
</style>
