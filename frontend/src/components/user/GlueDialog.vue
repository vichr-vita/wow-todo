<template>
	<!-- The login screen's GlueDialog: one message and an Okay button over a dimmed screen.
	The anonymous screens show failed logins and similar results in it. -->
	<div
		class="glue-dialog-overlay"
		@keydown.esc="emit('close')"
	>
		<div
			ref="dialog"
			class="glue-dialog"
			role="alertdialog"
			aria-modal="true"
			:aria-labelledby="textId"
		>
			<Message
				:id="textId"
				:variant="variant"
				class="glue-dialog-text"
			>
				<slot />
			</Message>
			<XButton
				data-sound="button"
				@click="emit('close')"
			>
				{{ $t('misc.okay') }}
			</XButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import {onMounted, useId, useTemplateRef} from 'vue'

import Message from '@/components/misc/Message.vue'

withDefaults(defineProps<{
	variant?: 'info' | 'danger' | 'success'
}>(), {
	variant: 'danger',
})

const emit = defineEmits<{
	close: []
}>()

const textId = useId()
const dialog = useTemplateRef('dialog')

// Enter or Space dismisses it, like the game's default dialog button.
onMounted(() => dialog.value?.querySelector('button')?.focus())
</script>

<style lang="scss" scoped>
.glue-dialog-overlay {
	position: fixed;
	inset: 0;
	z-index: 50;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 1rem;
	background: rgba(0, 0, 0, .45);

	// On a phone the form fills the middle of the screen, so the dialog sits over the
	// logo at the top and leaves the edit boxes and their labels readable.
	@media screen and (max-width: $tablet) {
		align-items: flex-start;
		padding-block-start: 1.5rem;
	}
}

.glue-dialog {
	@include wow-dialog;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: wow-px(10);
	inline-size: wow-px(330);
	max-inline-size: 100%;
	padding: wow-px(14) wow-px(16) wow-px(12);
	text-align: center;
}

// The message is plain white dialog text, not a boxed alert.
.glue-dialog-text {
	background: none;

	:deep(.message) {
		border: 0;
		background: none;
		padding: 0;
		color: var(--wow-white);
		font-size: 1.05rem;
		line-height: 1.35;
		text-shadow: 1px 1px 0 #000000;
	}
}
</style>
