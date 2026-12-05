<template>
	<component
		:is="is"
		class="shortcuts"
	>
		<template
			v-for="(k, i) in keys"
			:key="i"
		>
			<kbd>{{ k }}</kbd>
			<span v-if="i < keys.length - 1">{{ combination }}</span>
		</template>
	</component>
</template>

<script lang="ts" setup>
withDefaults(defineProps<{
	keys: string[],
	combination?: string,
	is?: string
}>(), {
	combination: '+',
	is: 'div',
})
</script>

<style lang="scss" scoped>
.shortcuts {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: wow-px(2);
}

// Each key is a small red binding button with the key name in white, as in the Key Bindings frame.
kbd {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-inline-size: wow-px(28);
	min-block-size: wow-px(22);
	padding: 0 wow-px(3);
	border-style: solid;
	border-color: transparent;
	border-width: 4px 6px 5px;
	@include wow-button-texture('up');
	border-radius: 0;
	background: none;
	box-shadow: none;
	@include wow-text-highlight;
	font-family: $wow-font;
	font-size: .8rem;
	line-height: 1;
}

span {
	padding: 0 wow-px(2);
	@include wow-text-gold;
	font-size: .8rem;
}
</style>
