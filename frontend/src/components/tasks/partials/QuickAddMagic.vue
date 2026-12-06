<template>
	<template v-if="mode !== 'disabled' && prefixes !== undefined">
		<span
			v-if="isQuickAddMode"
			v-tooltip="$t('task.quickAddMagic.quickEntryHint')"
			class="icon is-small show-helper-text"
		>
			<Icon :icon="['far', 'circle-question']" />
		</span>
		<template v-else>
			<BaseButton
				v-tooltip="$t('task.quickAddMagic.hint')"
				class="icon is-small show-helper-text quick-add-magic-trigger-btn"
				data-sound="window-open"
				:aria-label="$t('task.quickAddMagic.hint')"
				:class="{'is-highlighted': highlightHintIcon}"
				@click="open"
			>
				<Icon :icon="['far', 'circle-question']" />
			</BaseButton>
			<Modal
				:enabled="visible"
				variant="hint-modal"
				class="shorthand-modal"
				:aria-label="$t('task.quickAddMagic.title')"
				@close="close"
			>
				<!-- A short key list on a dialog with the title plate, like a tooltip of shorthands. -->
				<div class="shorthand">
					<h2 class="shorthand__title">
						{{ $t('task.quickAddMagic.title') }}
					</h2>
					<p class="shorthand__intro">
						{{ $t('task.quickAddMagic.intro') }}
					</p>
					<dl class="shorthand__keys">
						<template
							v-for="key in keys"
							:key="key.example"
						>
							<dt>{{ key.example }}</dt>
							<dd>{{ key.meaning }}</dd>
						</template>
					</dl>
					<div class="shorthand__footer">
						<XButton @click="close">
							{{ $t('misc.okay') }}
						</XButton>
					</div>
				</div>
			</Modal>
		</template>
	</template>
</template>

<script setup lang="ts">
import {ref, computed} from 'vue'

import {useI18n} from 'vue-i18n'

import BaseButton from '@/components/base/BaseButton.vue'
import XButton from '@/components/input/Button.vue'
import {playSound} from '@/helpers/wowSound'

import {PREFIXES} from '@/modules/quickAddMagic'
import {useAuthStore} from '@/stores/auth'
import {useQuickAddMode} from '@/composables/useQuickAddMode'

defineProps<{
	highlightHintIcon?: boolean,
}>()

const emit = defineEmits<{
	opened: []
	closed: []
}>()

const authStore = useAuthStore()
const {isQuickAddMode} = useQuickAddMode()

const visible = ref(false)
const mode = computed(() => authStore.settings.frontend_settings.quick_add_magic_mode)

const prefixes = computed(() => PREFIXES[mode.value])
const {t} = useI18n({useScope: 'global'})

// Each shorthand as the game would print it: what to type, then what it does.
// The date and repeat words are English only, so the examples are not translated.
const keys = computed(() => {
	const prefix = prefixes.value
	if (prefix === undefined) {
		return []
	}
	return [
		{example: `${prefix.label}Tag`, meaning: t('task.quickAddMagic.tag', {example: `${prefix.label}"Two Words"`})},
		{example: `${prefix.priority}1 … ${prefix.priority}5`, meaning: t('task.quickAddMagic.difficulty')},
		{example: `${prefix.assignee}name`, meaning: t('task.quickAddMagic.party')},
		{example: `${prefix.project}Zone`, meaning: t('task.quickAddMagic.zone', {example: `${prefix.project}"Two Words"`})},
		{example: 'Tomorrow, Feb 17, in 5 days', meaning: t('task.quickAddMagic.deadline', {time: 'at 17:00', timePM: '5pm'})},
		{example: 'Every 3 days', meaning: t('task.quickAddMagic.repeats')},
	]
})

function open() {
	visible.value = true
	emit('opened')
}

function close() {
	playSound('window-close')
	visible.value = false
	emit('closed')
}
</script>

<style lang="scss" scoped>
.show-helper-text {
	// Bulma adds pointer-events: none to the icon so we need to override it back here.
	pointer-events: auto !important;
}

.is-highlighted {
	color: inherit !important;
}

// The dialog is only as wide as its list, so the close box sits on its corner.
:global(.shorthand-modal .modal-content:not(.is-wide)) {
	max-inline-size: 30rem;
}

// A Classic dialog box with the title on the stone plate.
.shorthand {
	@include wow-dialog;
	position: relative;
	padding: wow-px(28) wow-px(14) wow-px(10);
	color: var(--wow-white);
	text-align: start;
	text-shadow: 1px 1px 0 #000000;
}

.shorthand__title {
	@include wow-text-gold;
	position: absolute;
	inset-block-start: wow-px(-11);
	inset-inline-start: 50%;
	margin: 0;
	padding: 0 wow-px(8);
	border: solid transparent;
	border-width: wow-px(9) wow-px(12);
	border-image: url('#{$wow-textures}/ui/dialog-header.png') 24 28 fill stretch;
	font-family: $wow-font;
	font-size: var(--wow-font-size);
	font-weight: 400;
	line-height: 1.3;
	white-space: nowrap;
	transform: translateX(-50%);

	[dir='rtl'] & {
		transform: translateX(50%);
	}
}

.shorthand__intro {
	margin-block-end: wow-px(6);
}

// Gold keys and white meanings, as a tooltip lists an item's lines.
.shorthand__keys {
	display: grid;
	grid-template-columns: minmax(0, auto) minmax(0, 1fr);
	gap: wow-px(4) wow-px(12);
	font-size: .9em;

	dt {
		@include wow-text-gold;
		overflow-wrap: anywhere;
	}

	dd {
		margin: 0;
	}

	@media screen and (max-width: $tablet - 1) {
		grid-template-columns: minmax(0, 1fr);
		row-gap: 0;

		dd {
			margin-block-end: wow-px(6);
		}
	}
}

.shorthand__footer {
	display: flex;
	justify-content: flex-end;
	padding-block-start: wow-px(10);
}
</style>
