import {computed, defineAsyncComponent, h, shallowRef, type VNode, type AsyncComponentLoader, watch, watchEffect} from 'vue'
import {tryOnScopeDispose} from '@vueuse/core'
import {useRoute, useRouter, type RouteLocationNormalizedGeneric, type RouteLocationRaw} from 'vue-router'
import {useBaseStore} from '@/stores/base'
import {closeWindow, consumeAppHistoryMove, replaceWindow} from '@/router/windowOpener'
import {playSound} from '@/helpers/wowSound'

export function useRouteWithModal() {
	const router = useRouter()
	const route = useRoute()
	const backdropView = computed(() => route.fullPath ? window.history.state?.backdropView : undefined)
	const baseStore = useBaseStore()

	const routeWithModal = computed(() => {
		return backdropView.value
			? router.resolve(backdropView.value) as RouteLocationNormalizedGeneric
			: route
	})

	// Dialogs that draw their own window (zone settings and the like) stay in the router view
	// over the backdrop page; only a page without its own window needs the modal wrapper.
	const dialogOverBackdrop = computed(() => Boolean(backdropView.value) && route.meta.showAsModal === true)

	const currentModal = shallowRef<VNode>()
	watchEffect(() => {
		if (!backdropView.value || dialogOverBackdrop.value) {
			currentModal.value = undefined
			return
		}

		// this is adapted from vue-router
		// https://github.com/vuejs/vue-router-next/blob/798cab0d1e21f9b4d45a2bd12b840d2c7415f38a/src/RouterView.ts#L125
		const routePropsOption = route.matched[0]?.props.default
		let routeProps = undefined
		if (routePropsOption) {
			if (routePropsOption === true) {
				routeProps = route.params
			} else {
				if (typeof routePropsOption === 'function') {
					routeProps = routePropsOption(route)
				} else {
					routeProps = routePropsOption
				}
			}
		}

		if (typeof routeProps === 'undefined') {
			currentModal.value = undefined
			return
		}

		routeProps.backdropView = backdropView.value

		let component = route.matched[0]?.components?.default

		if (typeof component === 'function') {
			component = defineAsyncComponent(component as AsyncComponentLoader)
		}

		if (!component) {
			currentModal.value = undefined
			return
		}
		currentModal.value = h(component, routeProps)
	})

	// Browser Back closes the quest window without Escape or its close box, which play the close
	// sound themselves, so it plays here. The history listener runs inside the popstate event, ahead
	// of the router's navigation, so the window is still open when it is told. The history only
	// reports popstate moves: Back, Forward and the app's own go() calls.
	let backClosesModal = false
	const stopListening = router.options.history.listen(() => {
		backClosesModal = !consumeAppHistoryMove() && currentModal.value !== undefined
	})
	tryOnScopeDispose(stopListening)
	watch(currentModal, (modal, previous) => {
		if (previous && !modal && backClosesModal) {
			playSound('quest-log-close')
		}
		backClosesModal = false
	})

	// Closes the quest window back to the view it was opened over. A quest moved to another zone while open
	// closes into that zone instead, in place of the quest's history entry.
	function closeModal() {
		const backdropRoute = backdropView.value ? router.resolve(backdropView.value) : undefined
		const backdropProjectId = Number(backdropRoute?.params.projectId)
		const currentProjectId = baseStore.currentProjectId
		if (backdropRoute?.name === 'project.view' && currentProjectId > 0 && backdropProjectId !== currentProjectId) {
			replaceWindow(router, {name: 'project.index', params: {projectId: currentProjectId}})
			return
		}

		// Entered directly, the window closes into its backdrop, else the current zone, else the Overview.
		let fallback: RouteLocationRaw = {name: 'home'}
		if (backdropRoute && backdropRoute.params?.projectId !== '0') {
			fallback = backdropRoute.fullPath
		} else if (currentProjectId !== 0) {
			fallback = {name: 'project.index', params: {projectId: currentProjectId}}
		}
		closeWindow(router, fallback)
	}

	return {routeWithModal, currentModal, dialogOverBackdrop, closeModal}
}
