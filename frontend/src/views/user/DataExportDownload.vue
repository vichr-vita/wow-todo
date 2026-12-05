<template>
	<!-- A dialog box in the middle of the screen, like the game's confirmation popups. -->
	<div class="export-download">
		<h1 class="export-title">
			{{ $t('user.export.downloadTitle') }}
		</h1>
		<template v-if="isLocalUser">
			<p>{{ $t('user.export.descriptionPasswordRequired') }}</p>
			<FormField
				id="currentPasswordDataExport"
				ref="passwordInput"
				v-model="password"
				:label="$t('user.settings.currentPassword')"
				:class="{'is-danger': errPasswordRequired}"
				:placeholder="$t('user.settings.currentPasswordPlaceholder')"
				type="password"
				:error="errPasswordRequired ? $t('user.deletion.passwordRequired') : null"
				@keyup="() => errPasswordRequired = password === ''"
			/>
		</template>

		<div class="export-buttons">
			<XButton
				:to="{name:'user.settings.data-export'}"
				variant="secondary"
			>
				{{ $t('user.export.requestNew') }}
			</XButton>
			<XButton
				v-focus
				:loading="downloadMutation.isPending.value"
				@click="download()"
			>
				{{ $t('misc.download') }}
			</XButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import {ref, computed} from 'vue'
import {useDownloadExportMutation} from '@/client/queries/dataExport'
import FormField from '@/components/input/FormField.vue'
import {useAuthStore} from '@/stores/auth'

const downloadMutation = useDownloadExportMutation()
const password = ref('')
const errPasswordRequired = ref(false)
const passwordInput = ref<InstanceType<typeof FormField>>()

const authStore = useAuthStore()
const isLocalUser = computed(() => authStore.info?.is_local_user)

function download() {
	if (password.value === '' && isLocalUser.value) {
		errPasswordRequired.value = true
		passwordInput.value?.focus()
		return
	}

	downloadMutation.mutate(password.value)
}
</script>

<style lang="scss" scoped>
.export-download {
	@include wow-dialog;
	inline-size: wow-px(400);
	max-inline-size: 100%;
	margin: 10vh auto 0;
	padding: wow-px(14) wow-px(16) wow-px(12);
	@include wow-text-highlight;
}

.export-title {
	@include wow-text-gold;
	font-size: 1.25rem;
	font-weight: 400;
	text-align: center;
	margin-block-end: wow-px(8);
}

.export-buttons {
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-end;
	gap: wow-px(6);
	margin-block-start: wow-px(12);
}
</style>
