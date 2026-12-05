<!--
	The view tabs of a zone (Quest Log, Gantt, Table, Kanban), drawn as the tabs that hang
	from the bottom edge of a Classic frame. ProjectWrapper places them under a view;
	a view whose frame does not span the wrapper sets `own-tabs` and places them itself.
-->
<template>
	<div
		ref="switchViewContainerRef"
		class="switch-view-container d-print-none"
	>
		<!-- Dropdown mode when buttons overflow: the active tab opens the list of views -->
		<Dropdown
			v-if="isOverflowing && views.length > 1"
			class="switch-view-dropdown"
		>
			<template #trigger="{ toggleOpen, open }">
				<SwitchView placement="bottom">
					<BaseButton
						class="switch-view-button is-active"
						:aria-expanded="open"
						:data-sound="open ? 'menu-close' : 'menu-open'"
						@click="toggleOpen"
					>
						{{ activeViewTitle }}
					</BaseButton>
				</SwitchView>
			</template>
			<template #default="{ close }">
				<div @click="close">
					<DropdownItem
						v-for="view in views"
						:key="view.id"
						:to="getViewRoute(view)"
						:class="{'is-active': view.id === viewId}"
					>
						{{ getViewTitle(view) }}
					</DropdownItem>
				</div>
			</template>
		</Dropdown>

		<!-- Inline buttons, hidden when overflowing but kept in DOM for width measurement -->
		<SwitchView
			v-if="views.length > 1"
			ref="switchViewRef"
			placement="bottom"
			:class="{'switch-view--hidden': isOverflowing || !overflowChecked}"
			:aria-hidden="isOverflowing || undefined"
		>
			<BaseButton
				v-for="view in views"
				:key="view.id"
				class="switch-view-button"
				:class="{'is-active': view.id === viewId}"
				:to="getViewRoute(view)"
				:tabindex="isOverflowing ? -1 : undefined"
				data-sound="tab"
			>
				{{ getViewTitle(view) }}
			</BaseButton>
		</SwitchView>
	</div>
</template>

<script setup lang="ts">
import {computed, ref, watch, nextTick, onMounted} from 'vue'
import {unrefElement, useResizeObserver} from '@vueuse/core'
import {useI18n} from 'vue-i18n'

import BaseButton from '@/components/base/BaseButton.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import SwitchView from '@/components/misc/SwitchView.vue'

import {useViewFiltersStore} from '@/stores/viewFilters'
import {useCurrentProject} from '@/composables/useCurrentProject'

import type {ProjectView} from '@/client/generated'

const props = defineProps<{
	projectId: number,
	viewId: number,
}>()

const {t} = useI18n()

const viewFiltersStore = useViewFiltersStore()
const {currentProject} = useCurrentProject()

const switchViewContainerRef = ref<HTMLElement>()
const switchViewRef = ref<InstanceType<typeof SwitchView>>()
const isOverflowing = ref(false)
const overflowChecked = ref(false)

function checkOverflow() {
	const switchView = unrefElement(switchViewRef)
	if (!switchView || !switchViewContainerRef.value) {
		return
	}
	const buttonsWidth = switchView.scrollWidth
	const containerWidth = switchViewContainerRef.value.clientWidth
	isOverflowing.value = buttonsWidth > containerWidth
	overflowChecked.value = true
}

onMounted(() => {
	checkOverflow()
})

useResizeObserver(switchViewContainerRef, () => {
	requestAnimationFrame(() => checkOverflow())
})

const views = computed(() => currentProject.value?.views ?? [])

const activeViewTitle = computed(() => {
	const activeView = views.value.find((view: ProjectView) => view.id === props.viewId)
	return activeView ? getViewTitle(activeView) : ''
})

// Re-check overflow when views change
watch(views, () => {
	nextTick(() => checkOverflow())
})

function getViewTitle(view: ProjectView) {
	switch (view.title) {
		case 'List':
			return t('project.list.title')
		case 'Gantt':
			return t('project.gantt.title')
		case 'Table':
			return t('project.table.title')
		case 'Kanban':
			return t('project.kanban.title')
	}

	return view.title ?? ''
}

function getViewRoute(view: ProjectView) {
	const viewId = view.id ?? 0
	const storedQuery = viewFiltersStore.getViewQuery(viewId)
	return {
		name: 'project.view',
		params: {projectId: props.projectId, viewId},
		query: storedQuery,
	}
}
</script>

<style lang="scss" scoped>
.switch-view-container {
	position: relative;
	display: flex;
	align-items: flex-start;
	min-inline-size: 0;
}

.switch-view--hidden {
	position: absolute;
	visibility: hidden;
	pointer-events: none;
	white-space: nowrap;
	inset-inline-start: 0;
	inset-inline-end: 0;
	overflow: hidden;
}
</style>
