<template>
	<!-- The Classic login screen ("glue" screen): a painted backdrop, the logo in the
	corner, the form in the middle and small realm and legal text along the bottom.
	App.vue wraps every anonymous route in it, Ready.vue its boot errors. -->
	<div
		class="no-auth-wrapper"
		:class="`backdrop-${backdrop}`"
	>
		<Logo class="logo" />
		<aside
			v-if="motd !== ''"
			class="server-alert"
		>
			<h2 class="server-alert-title">
				{{ $t('misc.serverAlert') }}
			</h2>
			<p>{{ motd }}</p>
		</aside>
		<main
			id="main-content"
			tabindex="-1"
			class="glue-content"
			:class="{'is-bare': isLogin}"
		>
			<h1
				v-if="title && !isLogin"
				class="glue-title"
			>
				{{ title }}
			</h1>
			<slot />
		</main>
		<!-- Version text bottom left, copyright line centred, realm button bottom right. -->
		<footer class="glue-footer">
			<BaseButton
				class="glue-version"
				:title="$t('misc.poweredBy')"
				:href="`${POWERED_BY}&utm_medium=login`"
				target="_blank"
			>
				{{ $t('misc.versionLine', {version: (configStore.version || frontendVersion).replace(/^v/, '')}) }}
			</BaseButton>
			<Legal class="glue-legal" />
			<div class="glue-realm">
				<ApiConfig v-if="shouldShowApiConfig" />
			</div>
		</footer>
	</div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

import Logo from '@/components/home/Logo.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import Legal from '@/components/misc/Legal.vue'
import ApiConfig from '@/components/misc/ApiConfig.vue'

import { useTitle } from '@/composables/useTitle'
import { useConfigStore } from '@/stores/config'
import { isDesktopApp } from '@/helpers/desktopAuth'
import { POWERED_BY } from '@/urls'
import {VERSION as frontendVersion} from '@/version.json'

const props = withDefaults(
	defineProps<{
		showApiConfig?: boolean;
	}>(),
	{
		showApiConfig: false,
	},
)

const isDesktop = isDesktopApp()
const hasStoredApiUrl = isDesktop && localStorage.getItem('API_URL') !== null
const shouldShowApiConfig = computed(() => props.showApiConfig && (!isDesktop || hasStoredApiUrl))

const configStore = useConfigStore()
const motd = computed(() => configStore.motd)

const route = useRoute()
const { t } = useI18n({ useScope: 'global' })
const title = computed(() =>
	route.meta?.title ? t(route.meta.title as string) : '',
)
useTitle(() => title.value)

// The log in form stands on the painting like the game's; every other screen sits in a glue dialog.
const isLogin = computed(() => route.name === 'user.login')

// Each screen gets its own loading screen painting, like a new zone would.
const backdrop = computed(() => {
	switch (route.name) {
		case 'user.login':
			return 'ironforge'
		case 'user.register':
			return 'zephras'
		default:
			return 'excavation'
	}
})
</script>

<style lang="scss" scoped>
// Loading screen paintings are letterboxed: the art fills the middle 738 of 1081 rows.
$painting-aspect: 2.7;

.no-auth-wrapper {
	position: relative;
	isolation: isolate;
	min-block-size: 100vh;
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: wow-px(12) 1rem;
	color: var(--wow-white);

	// The painting, cropped to its art and darkened towards the edges so the gold text reads.
	&::before {
		content: '';
		position: fixed;
		inset: 0;
		z-index: -1;
		background:
			radial-gradient(ellipse at 50% 55%, rgba(0, 0, 0, .15) 0%, rgba(0, 0, 0, .35) 45%, rgba(0, 0, 0, .8) 100%),
			linear-gradient(to top, rgba(0, 0, 0, .75), transparent 22%),
			var(--painting) center / max(100%, calc(100vh * #{$painting-aspect})) auto no-repeat,
			#000000;
	}
}

.backdrop-ironforge { --painting: url('/wow/backgrounds/oldironforge.jpg'); }
.backdrop-zephras { --painting: url('/wow/backgrounds/zephrasisle.jpg'); }
.backdrop-excavation { --painting: url('/wow/backgrounds/excavation.jpg'); }

// The logo sits in the top left corner, fully on screen, as on the game's login screen.
.logo {
	inline-size: wow-px(230);
	max-inline-size: 100%;
	align-self: flex-start;
	filter: drop-shadow(0 0 wow-px(8) rgba(0, 0, 0, .8));

	:deep(img) {
		inline-size: 100%;
	}

	@media screen and (min-width: $tablet) {
		position: absolute;
		inset-block-start: wow-px(6);
		inset-inline-start: wow-px(14);
	}

	@media screen and (max-width: $tablet - 1) {
		align-self: center;
		inline-size: wow-px(190);
	}
}

// The game's "Server Alert" box: a glue tooltip with gold title and white news text.
.server-alert {
	@include wow-backdrop('glue-tooltip-border', 16, 4, rgba(0, 0, 0, .75));
	max-inline-size: wow-px(260);
	padding: wow-px(8) wow-px(12);
	margin-block-end: 1rem;
	white-space: pre-line;
	text-shadow: 1px 1px 0 #000000;

	@media screen and (min-width: $tablet) {
		position: absolute;
		inset-block-start: wow-px(160);
		inset-inline-start: wow-px(12);
	}
}

.server-alert-title {
	@include wow-text-gold;
	font-size: 1rem;
	font-weight: 400;
	margin-block-end: .25rem;
}

.glue-content {
	inline-size: 100%;
	max-inline-size: wow-px(330);
	margin-block: auto;
	padding-block: 1.5rem;

	&:focus {
		outline: none;
	}

	// Every screen but log in sits in a glue dialog box.
	&:not(.is-bare) {
		@include wow-backdrop('glue-tooltip-border', 16, 4, rgba(0, 0, 0, .8));
		max-inline-size: wow-px(380);
		padding: wow-px(14) wow-px(18) wow-px(16);
	}

	&.is-bare {
		max-inline-size: wow-px(250);
		margin-block-start: max(1.5rem, 30vh);
	}
}

.glue-title {
	@include wow-text-gold;
	font-family: $wow-font;
	font-size: 1.35rem;
	font-weight: 400;
	text-align: center;
	margin-block-end: 1rem;
}

.glue-footer {
	inline-size: 100%;
	display: grid;
	grid-template-columns: 1fr auto 1fr;
	align-items: end;
	gap: wow-px(6) 1rem;
	font-size: .85rem;
}

// The client's version line: small grey print in the bottom left corner.
.glue-version {
	justify-self: start;
	color: var(--wow-gray);
	font-size: .75rem;
	text-shadow: 1px 1px 0 #000000;

	&:hover,
	&:focus-visible {
		color: var(--wow-white);
	}
}

.glue-realm {
	justify-self: end;
}

@media screen and (max-width: $tablet - 1) {
	.glue-footer {
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		text-align: center;
	}

	.glue-realm {
		grid-row: 1;
		justify-self: center;
	}

	.glue-version {
		justify-self: center;
	}
}

// The glue screen's own controls. The game draws them bigger than in-world ones:
// grey stone edit boxes, gold labels above and wide red glue buttons.
.glue-content,
.glue-footer {
	:deep(.label) {
		@include wow-text-gold;
		font-size: 1.1rem;
		text-align: center;
		text-shadow: 1px 1px 0 #000000, 0 0 wow-px(4) #000000;
	}

	:deep(.input) {
		border-style: solid;
		border-color: transparent;
		border-width: wow-px(6) wow-px(7);
		border-image: url('#{$wow-textures}/ui/glue-editbox.png') 6 7 fill stretch;
		background: none;
		block-size: wow-px(34);
		padding-block: 0;
		color: var(--wow-white);
		font-size: 1rem;

		&::placeholder {
			color: rgba(255, 255, 255, .45);
		}

		// Focus shows the caret and a brighter stone edge, not a web outline.
		&:focus {
			box-shadow: none;
			outline: none;
			filter: brightness(1.35);
		}
	}

	:deep(.help) {
		text-align: center;
		text-shadow: 1px 1px 0 #000000, 0 0 wow-px(4) #000000;
	}

	// A button row of a glue dialog: centred, wrapping on a narrow screen.
	:deep(.glue-buttons) {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: wow-px(6) wow-px(10);
		margin-block-start: wow-px(10);
	}

	// A card inside the glue dialog would draw a second frame; the dialog is enough.
	:deep(.card) {
		border: 0;
		border-image: none;
		background: none;
		margin: 0;

		.card-content {
			padding: 0;
		}
	}

	// Glue screens print results as coloured text, not boxed alerts.
	:deep(.message-wrapper) {
		background: none;
	}

	:deep(.message) {
		border: 0;
		background: none;
		padding: 0;
		text-align: center;
		color: var(--wow-white);
		text-shadow: 1px 1px 0 #000000, 0 0 wow-px(4) #000000;

		&.danger {
			color: var(--wow-red);
		}

		&.success {
			color: var(--wow-green);
		}

		&.warning {
			color: var(--wow-gold);
		}
	}

	:deep(.button.button:not(.is-text)) {
		border-width: wow-px(9) wow-px(11) wow-px(10);
		border-image: url('#{$wow-textures}/ui/glue-button-up.png') 12 14 13 14 fill stretch;
		min-inline-size: wow-px(140);
		min-block-size: wow-px(34);
		font-size: 1.05rem;

		&::before {
			inset: wow-px(-9) wow-px(-11) wow-px(-10);
			background-image: url('#{$wow-textures}/ui/glue-button-highlight.png');
		}

		// Focus lights the button with its glow, as in the game, instead of a box around the shadow.
		&:focus-visible {
			outline: none;
		}

		&:active,
		&.is-active {
			border-image: url('#{$wow-textures}/ui/glue-button-down.png') 12 14 13 14 fill stretch;
		}

		&[disabled],
		&[aria-disabled='true'],
		&.is-loading {
			border-image: url('#{$wow-textures}/ui/glue-button-disabled.png') 12 14 13 14 fill stretch;
		}
	}
}
</style>
