<template>
	<div class="legal-links">
		<template
			v-for="(link, index) in legalLinks"
			:key="index"
		>
			<span v-if="index > 0"> | </span>
			<BaseButton :href="link.url">
				{{ link.text }}
			</BaseButton>
		</template>
	</div>
</template>

<script lang="ts" setup>
import BaseButton from '@/components/base/BaseButton.vue'
import {useLegalLinks} from '@/composables/useLegalLinks'

const legalLinks = useLegalLinks()
</script>

<style lang="scss" scoped>
// The small copyright line along the bottom of the login screen.
.legal-links {
	@include wow-text-gold;
	font-size: .85rem;

	a:hover {
		color: var(--wow-white);
	}
}
</style>
