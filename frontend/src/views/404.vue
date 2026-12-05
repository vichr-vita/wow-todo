<template>
	<!-- An unknown address answers like the game's StaticPopup: the message and one button home. -->
	<div class="not-found">
		<div class="not-found-dialog">
			<h1 class="not-found-title">
				{{ $t('404.title') }}
			</h1>
			<p>{{ $t('404.text') }}</p>
			<XButton :to="{name: 'home'}">
				{{ $t('misc.okay') }}
			</XButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import {useTitle} from '@/composables/useTitle'

useTitle(() => '404')
</script>

<style lang="scss" scoped>
.not-found {
	display: flex;
	justify-content: center;
	padding-block-start: 15vh;
}

.not-found-dialog {
	@include wow-dialog;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: wow-px(10);
	inline-size: wow-px(320);
	max-inline-size: 100%;
	padding: wow-px(14) wow-px(16) wow-px(12);
	text-align: center;
	@include wow-text-highlight;
}

.not-found-title {
	@include wow-text-gold;
	font-size: 1.25rem;
	font-weight: 400;
	margin: 0;
}
</style>
