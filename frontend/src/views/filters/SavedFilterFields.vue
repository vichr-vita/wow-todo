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
						class="wow-note-box"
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
