<template>
	<Modal @close="close()">
		<Card
			class="keyboard-shortcuts"
			:shadow="false"
			:title="$t('keyboardShortcuts.title')"
			:show-close="true"
			@close="close()"
		>
			<template
				v-for="(s, i) in shortcuts"
				:key="i"
			>
				<h3 class="shortcut-section">
					{{ $t(s.title) }}
				</h3>

				<Message
					v-if="s.available"
					class="mbe-4"
				>
					{{
						typeof s.available === 'undefined' ?
							$t('keyboardShortcuts.allPages') :
							(
								s.available($route)
									? $t('keyboardShortcuts.currentPageOnly')
									: $t('keyboardShortcuts.somePagesOnly')
							)
					}}
				</Message>

				<dl class="shortcut-list">
					<template
						v-for="(sc, si) in s.shortcuts"
						:key="si"
					>
						<dt class="shortcut-title">
							{{ $t(sc.title) }}
						</dt>
						<Shortcut
							is="dd"
							class="shortcut-keys"
							:keys="sc.keys"
							:combination="sc.combination && $t(`keyboardShortcuts.${sc.combination}`)"
						/>
					</template>
				</dl>
			</template>
		</Card>
	</Modal>
</template>

<script lang="ts" setup>
import {useBaseStore} from '@/stores/base'
import {playSound} from '@/helpers/wowSound'

import Shortcut from '@/components/misc/Shortcut.vue'
import Message from '@/components/misc/Message.vue'

import {KEYBOARD_SHORTCUTS as shortcuts} from './shortcuts'

// Closes the dialog from its close box, Escape or a click outside.
function close() {
	playSound('menu-close')
	useBaseStore().setKeyboardShortcutsActive(false)
}
</script>

<style lang="scss" scoped>
// The Key Bindings frame: a dialog box with the title on the stone header plate, gold
// section headers, white command names and the keys on small red binding buttons.
.keyboard-shortcuts {
	margin-block-start: wow-px(28);
	text-align: start;
}

.keyboard-shortcuts :deep(.card-header) {
	position: relative;
	justify-content: center;
	min-block-size: wow-px(14);
	border-block-end: 0;
}

.keyboard-shortcuts :deep(.card-header-title) {
	position: absolute;
	inset-block-start: wow-px(-27);
	inset-inline-start: 50%;
	transform: translateX(-50%);
	justify-content: center;
	align-items: flex-start;
	inline-size: wow-px(190);
	block-size: wow-px(41);
	padding: wow-px(10) 0 0;
	background: url('#{$wow-textures}/ui/dialog-header.png') center / 100% 100% no-repeat;
	font-size: var(--wow-font-size);
	white-space: nowrap;

	[dir="rtl"] & {
		transform: translateX(50%);
	}
}

// Repeats the classes to outrank Modal.vue, which hides card close icons on wide screens.
.keyboard-shortcuts.card :deep(.card-header .card-header-icon.close) {
	display: block;
	position: absolute;
	inset-block-start: wow-px(-8);
	inset-inline-end: wow-px(-8);
	inline-size: wow-px(24);
	block-size: wow-px(23);
	padding: 0;
	background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

	&:active {
		background-image: url('#{$wow-textures}/ui/close-down.png');
	}

	.icon {
		display: none;
	}
}

.keyboard-shortcuts :deep(.card-content) {
	padding-block-start: .25rem;
}

.shortcut-section {
	margin: 1rem 0 .35rem;
	padding-block-end: .2rem;
	border-block-end: 1px solid rgba(107, 100, 87, .6);
	@include wow-text-gold;
	font-family: $wow-font;
	font-size: 1rem;
	font-weight: 400;

	&:first-child {
		margin-block-start: 0;
	}
}

// The page note is a small grey line under the header, like the hint text of an options panel.
.keyboard-shortcuts :deep(.message-wrapper) {
	margin-block-end: .25rem !important;
	background: none;
}

.keyboard-shortcuts :deep(.message) {
	padding: 0;
	border: 0;
	color: var(--wow-header);
	font-size: .8rem;
}

.shortcut-list {
	display: grid;
	grid-template-columns: minmax(0, 1fr) auto;
	align-items: center;
	gap: .2rem 1rem;
	margin: 0;
}

.shortcut-title {
	@include wow-text-highlight;
	font-size: .9rem;
}

.shortcut-keys {
	justify-content: end;
	margin: 0;
}
</style>

<style lang="scss">
// The dialog has its own close box, so the modal's floating one stays hidden.
.modal-container:has(.keyboard-shortcuts) > .close {
	display: none;
}

// On small screens the modal strips card chrome; this dialog keeps its frame.
@media screen and (max-width: $tablet) {
	.modal-content .card.keyboard-shortcuts {
		border: wow-px(11) solid transparent !important;
		border-image: url('#{$wow-textures}/frames/dialog-border.png') 32 / wow-px(32) round !important;
		min-block-size: calc(100dvh - #{wow-px(28)});
	}
}
</style>
