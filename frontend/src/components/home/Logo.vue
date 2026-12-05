<script setup lang="ts">
import {ref} from 'vue'

// The interface is always dark, so a dark custom logo wins over the light one.
const customLogo = window.CUSTOM_LOGO_URL_DARK || window.CUSTOM_LOGO_URL || ''
const artMissing = ref(false)
</script>

<template>
	<div class="logo-wrapper">
		<img
			v-if="customLogo"
			:src="customLogo"
			alt="Quest Log"
			class="logo"
		>
		<img
			v-else-if="!artMissing"
			src="/wow/textures/glues/common/glues-wow-foreverlogo.png"
			alt="Quest Log"
			class="logo"
			@error="artMissing = true"
		>
		<span
			v-else
			class="logo-text"
		>Quest Log</span>
	</div>
</template>

<style lang="scss" scoped>
.logo {
	display: block;
	max-inline-size: 100%;
	max-block-size: 100%;
}

.logo-text {
	font-family: $wow-font-quest;
	font-size: 2rem;
	color: var(--wow-gold);
	text-shadow: 1px 1px 0 #000000;
}
</style>
