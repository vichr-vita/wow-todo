<template>
	<!-- The game's loading screen: a painting, the logo and a still hourglass. It covers the
	whole app while it boots and, after Log In, until the world has loaded. -->
	<section
		class="loading-screen"
		role="status"
	>
		<Logo class="logo" />
		<p class="loading-text">
			<span class="hourglass" />
			{{ $t('ready.loading') }}
		</p>
	</section>
</template>

<script lang="ts" setup>
import Logo from '@/components/home/Logo.vue'
</script>

<style lang="scss" scoped>
.loading-screen {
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
</style>
