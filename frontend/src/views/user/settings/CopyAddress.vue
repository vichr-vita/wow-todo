<!-- A read-only address another add-on needs (CalDAV, Atom feed, MCP), titled in gold and
shown whole in an inset box that wraps on a phone, with its Copy button beside it.
Used by the AddOns panels of the settings. -->
<script setup lang="ts">
import {useId} from 'vue'

import XButton from '@/components/input/Button.vue'
import {useCopyToClipboard} from '@/composables/useCopyToClipboard'

defineProps<{
	address: string
	label: string
}>()

const labelId = useId()
const copy = useCopyToClipboard()
</script>

<template>
	<div
		class="copy-address"
		role="group"
		:aria-labelledby="labelId"
	>
		<span
			:id="labelId"
			class="label"
		>{{ label }}</span>
		<div class="address-row">
			<span class="address">{{ address }}</span>
			<XButton
				:shadow="false"
				:wrap="false"
				@click="copy(address)"
			>
				{{ $t('user.settings.copy') }}
			</XButton>
		</div>
	</div>
</template>

<style lang="scss" scoped>
.copy-address {
	margin-block: wow-px(8) wow-px(10);

	.label {
		display: block;
		margin-block-end: wow-px(3);
	}
}

.address-row {
	display: flex;
	align-items: center;
	gap: wow-px(6);
}

// The glue edit box of the other Options fields, holding the whole address as plain text.
// Long addresses break anywhere rather than run under the button.
.address {
	@include wow-edit-box;
	flex: 1 1 0;
	min-inline-size: 0;
	padding: wow-px(2) wow-px(4);
	border-style: solid;
	border-color: transparent;
	color: var(--wow-white);
	text-shadow: 1px 1px 0 #000000;
	line-height: 1.35;
	overflow-wrap: anywhere;
	user-select: all;
}
</style>
