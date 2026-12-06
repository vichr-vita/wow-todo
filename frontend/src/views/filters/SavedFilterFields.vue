<!--
	The body of the New and Edit Saved Filter dialogs, laid out like an Interface Options
	panel: a box with the filter's name and note as option rows, then the box of search
	rules. FilterNew.vue and FilterEdit.vue put it inside their CreateEdit frame.
-->
<template>
	<div class="saved-filter-fields">
		<p
			v-if="intro"
			class="saved-filter-intro"
		>
			{{ intro }}
		</p>
		<fieldset class="wow-options-box saved-filter-identity">
			<legend>{{ $t('filters.sections.identity') }}</legend>
			<div class="wow-option-rows">
				<FormField
					id="Title"
					v-model="filter.title"
					v-focus
					:label="$t('filters.attributes.title')"
					:class="{ 'is-danger': !titleValid }"
					:disabled="disabled"
					type="text"
					:error="titleValid ? null : $t('filters.create.titleRequired')"
					@focusout="emit('titleFocusout')"
				/>
				<FormField
					class="saved-filter-description"
					:label="$t('filters.attributes.description')"
				>
					<Editor
						id="description"
						v-model="filter.description"
						class="saved-filter-note"
						:class="{ 'disabled': disabled}"
						:disabled="disabled"
						:placeholder="$t('filters.attributes.descriptionPlaceholder')"
					/>
				</FormField>
			</div>
		</fieldset>
		<Filters
			v-model="filter.filters"
			:class="{ 'disabled': disabled}"
			:disabled="disabled"
			class="has-no-shadow has-no-border saved-filter-rules"
			:has-footer="false"
			:change-immediately="true"
		/>
	</div>
</template>

<script setup lang="ts">
import Editor from '@/components/input/AsyncEditor'
import FormField from '@/components/input/FormField.vue'
import Filters from '@/components/project/partials/Filters.vue'

import type {SavedFilterDraft} from '@/client/queries/savedFilters'

defineProps<{
	titleValid: boolean,
	disabled: boolean,
	intro?: string,
}>()

const emit = defineEmits<{
	'titleFocusout': [],
}>()

const filter = defineModel<SavedFilterDraft>({required: true})
</script>

<style lang="scss" scoped>
// Modal.vue stretches every card to the phone's height; this one is a part of the form.
.saved-filter-fields .saved-filter-rules {
	min-block-size: 0;
}

.saved-filter-intro {
	@include wow-text-highlight;
	margin-block-end: wow-px(4);
}

// Lines its labels up with the rules box under it.
.saved-filter-identity {
	--wow-option-label-min: 6.8em;

	margin-block-end: wow-px(4);
}

.saved-filter-identity :deep(.input) {
	@include wow-edit-box;
}

// The note is a glue edit box that grows with its text. The Format menu button sits in its
// corner like the emote button of a chat edit box; Edit stays under it.
.saved-filter-note {
	position: relative;
	border: wow-px(5) solid transparent;
	border-width: wow-px(5) wow-px(6);
	border-image: url('#{$wow-textures}/ui/glue-editbox.png') 6 7 fill stretch;

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}

	:deep(.tiptap__wrapper) {
		background: none;
		box-shadow: none;
	}

	:deep(.tiptap__editor),
	:deep(.tiptap__editor.tiptap__editor-is-edit-enabled) {
		// Two lines, so the placeholder fits on a phone.
		min-block-size: wow-px(58);
		max-block-size: wow-px(120);
		overflow-y: auto;
	}

	:deep(.ProseMirror) {
		padding: wow-px(4) wow-px(30) wow-px(4) wow-px(6);
		color: var(--wow-white);
		text-shadow: 1px 1px 0 #000000;
	}

	:deep(p.is-editor-empty::before),
	:deep(p[data-placeholder]::before) {
		color: var(--wow-gray);
	}

	:deep(.tiptap__edit-bar:not(:has(.done-edit))) {
		position: absolute;
		inset-block-end: wow-px(3);
		inset-inline-end: wow-px(3);
		margin: 0;
	}

	:deep(.tiptap__edit-bar:has(.done-edit)) {
		margin-block-start: wow-px(4);
	}
}
</style>

<style lang="scss">
// The two-column options need more room than a default dialog, but less than a wide one.
.modal-content.is-wide:has(.saved-filter-fields) {
	max-inline-size: 52rem;

	@media screen and (max-width: $tablet) {
		inline-size: 100%;
		max-inline-size: none;
	}
}
</style>
