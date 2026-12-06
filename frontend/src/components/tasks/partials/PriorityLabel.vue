<template>
	<span
		v-if="!done && (showAll || priority >= minimumPriority)"
		:class="difficultyClass(priority)"
		class="priority-label"
	>
		{{ $t(difficultyLabelKey(priority)) }}
	</span>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {PRIORITIES as priorities} from '@/constants/priorities'
import {difficultyClass, difficultyLabelKey} from '@/helpers/wowDifficulty'
import {useAuthStore} from '@/stores/auth'
	
withDefaults(defineProps<{
	priority: number,
	showAll?: boolean,
	done?: boolean
}>(), {
	showAll: false,
	done: false,
})

const authStore = useAuthStore()

const minimumPriority = computed(() => {
	return authStore.settings.frontend_settings.minimum_priority || priorities.MEDIUM
})
</script>

<style lang="scss" scoped>
// The difficulty name in its quest colour; the global classes set the colour.
.priority-label {
	inline-size: auto !important; // To override the width set in tasks
	white-space: nowrap;
}
</style>
