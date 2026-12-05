<template>
	<div
		class="card"
		:class="{'has-no-shadow': !shadow}"
	>
		<header
			v-if="title !== ''"
			class="card-header"
		>
			<p class="card-header-title">
				{{ title }}
			</p>
			<BaseButton
				v-if="showClose"
				class="card-header-icon close"
				:aria-label="$t('misc.close')"
				@click="$emit('close')"
			>	
				<span class="icon">
					<Icon icon="times" />
				</span>
			</BaseButton>
		</header>
		<div
			class="card-content loader-container"
			:class="{
				'p-0': !padding,
				'is-loading': showLoading
			}"
		>
			<div :class="{'content': hasContent}">
				<slot />
			</div>
		</div>

		<footer
			v-if="$slots.footer"
			class="card-footer"
		>
			<slot name="footer" />
		</footer>
	</div>
</template>

<script setup lang="ts">
import BaseButton from '@/components/base/BaseButton.vue'
import {useDelayedLoading} from '@/composables/useDelayedLoading'

const props = withDefaults(defineProps<{
	title?: string
	padding?: boolean
	shadow?: boolean
	hasContent?: boolean
	loading?: boolean
	showClose?: boolean
}>(), {
	title: '',
	padding: true,
	shadow: true,
	hasContent: true,
	loading: false,
	showClose: false,
})

defineEmits<{
	'close': []
}>()

const showLoading = useDelayedLoading(() => props.loading)
</script>

<style lang="scss" scoped>
// A card is a Classic dialog box: the dark tiled panel inside the stone border.
.card {
	@include wow-dialog;
	margin-block-end: 1rem;
	color: var(--text);
	max-inline-size: 100%;

	@media print {
		border: none;
	}
}

.card-header {
	background-color: transparent;
	align-items: stretch;
	display: flex;
	box-shadow: none;
	border-block-end: 1px solid rgba(107, 100, 87, .5);
}

.card-header-title {
	@include wow-text-gold;
	align-items: center;
	display: flex;
	flex-grow: 1;
	font-weight: 400;
	font-size: 1.1rem;
	padding: 0.6rem 1rem;

	&.is-centered {
		justify-content: center;
	}
}

.card-header-icon {
	align-items: center;
	cursor: pointer;
	display: flex;
	justify-content: center;
	padding: 0.6rem 1rem;
	color: var(--wow-gold);

	&:hover {
		color: var(--wow-white);
	}

	// The close box of a Classic window. The pseudo element widens its hit area for touch.
	&.close {
		position: relative;
		align-self: center;
		inline-size: wow-px(24);
		block-size: wow-px(23);
		margin-inline-end: wow-px(8);
		padding: 0;
		background: url('#{$wow-textures}/ui/close-up.png') center / 100% 100% no-repeat;

		&::after {
			content: '';
			position: absolute;
			inset: -10px;
		}

		&:active {
			background-image: url('#{$wow-textures}/ui/close-down.png');
		}

		.icon {
			visibility: hidden;
		}

		@at-root .no-wow-assets & .icon {
			visibility: visible;
		}
	}
}

.card-content {
	background-color: transparent;
	padding: 1.25rem;

	// Utility classes like .p-0 are defined globally with lower specificity
	// than Vue-scoped selectors; restore precedence explicitly.
	&.p-0 {
		padding: 0;
	}
}

.card-footer {
	align-items: stretch;
	background-color: transparent;
	border-block-start: 1px solid rgba(107, 100, 87, .5);
	padding: .75rem 1rem;
	display: flex;
	justify-content: flex-end;
	gap: .5rem;
}
</style>
