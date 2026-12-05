import {onScopeDispose} from 'vue'

const EDGE = 80
const MAX_STEP = 18

// Scrolls the page while a finger drags something near the top or bottom of the screen,
// so a drop target below the fold can be reached. Call start() when a touch drag lifts
// the item and stop() when it ends. The top edge starts under the fixed header.
// Sortable's own fallback autoscroll is not used for this: it keeps scrolling with a stale
// pointer position after the finger leaves the edge.
export function useTouchDragAutoScroll() {
	let pointerY: number | null = null
	let frame = 0

	function track(event: PointerEvent | TouchEvent) {
		pointerY = 'touches' in event ? (event.touches[0]?.clientY ?? pointerY) : event.clientY
	}

	function step() {
		if (pointerY !== null) {
			const top = document.querySelector('.navbar')?.getBoundingClientRect().bottom ?? 0
			const bottom = window.innerHeight
			let delta = 0
			if (pointerY > bottom - EDGE) {
				delta = MAX_STEP * Math.min(1, (pointerY - (bottom - EDGE)) / EDGE)
			} else if (pointerY < top + EDGE) {
				delta = -MAX_STEP * Math.min(1, (top + EDGE - pointerY) / EDGE)
			}
			if (delta !== 0) {
				window.scrollBy(0, delta)
			}
		}
		frame = requestAnimationFrame(step)
	}

	function start() {
		stop()
		document.addEventListener('pointermove', track, {passive: true})
		document.addEventListener('touchmove', track, {passive: true})
		frame = requestAnimationFrame(step)
	}

	function stop() {
		cancelAnimationFrame(frame)
		frame = 0
		pointerY = null
		document.removeEventListener('pointermove', track)
		document.removeEventListener('touchmove', track)
	}

	onScopeDispose(stop)

	return {start, stop}
}
