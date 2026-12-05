<!--
	The body of the New and Edit Saved Filter dialogs: title and description side by side,
	then the search rules in the Simple / Advanced options panel. FilterNew.vue and
	FilterEdit.vue put it inside their CreateEdit frame.
-->
<template>
	<div class="saved-filter-fields">
		<p
			v-if="intro"
			class="saved-filter-intro"
		>
			{{ intro }}
		</p>
		<div class="saved-filter-identity">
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
			<div class="saved-filter-description">
				<FormField :label="$t('filters.attributes.description')">
					<Editor
						id="description"
						v-model="filter.description"
						:class="{ 'disabled': disabled}"
						:disabled="disabled"
						:placeholder="$t('filters.attributes.descriptionPlaceholder')"
					/>
				</FormField>
			</div>
		</div>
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
	margin-block-end: wow-px(10);
}

// Title and description share a row on wide screens, like two option controls.
.saved-filter-identity {
	display: grid;
	grid-template-columns: 1fr;
	column-gap: wow-px(20);
	margin-block-end: wow-px(8);

	@media screen and (min-width: $tablet) {
		grid-template-columns: 1fr 1fr;
	}
}

// Glue edit boxes: a black well in the grey stone rim, as on the login screen and in Options.
.saved-filter-identity :deep(.input) {
	border-width: wow-px(5) wow-px(6);
	border-image: url('#{$wow-textures}/ui/glue-editbox.png') 6 7 fill stretch;
	background: none;
	box-shadow: none;
	min-block-size: wow-px(30);

	&:focus {
		box-shadow: none;
		filter: brightness(1.35);
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}

// The description is a taller glue edit box. Its Edit and Format controls sit under it.
.saved-filter-description :deep(.tiptap__wrapper) {
	border: wow-px(5) solid transparent;
	border-width: wow-px(5) wow-px(6);
	border-image: url('#{$wow-textures}/ui/glue-editbox.png') 6 7 fill stretch;
	background: none;
	box-shadow: none;

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		border-image: none;
	}
}

.saved-filter-description :deep(.tiptap__editor) {
	min-block-size: wow-px(60);
	max-block-size: wow-px(120);
	overflow-y: auto;

	.ProseMirror {
		padding: wow-px(4) wow-px(6);
		color: var(--wow-white);
		text-shadow: 1px 1px 0 #000000;
	}

	p.is-editor-empty::before,
	p[data-placeholder]::before {
		color: var(--wow-gray);
	}
}

.saved-filter-description :deep(.tiptap__edit-bar),
.saved-filter-description :deep(.tiptap__editor-actions) {
	margin-block-start: wow-px(4);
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
