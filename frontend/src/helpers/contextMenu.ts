export interface MenuPoint {
	x: number
	y: number
}

// Decides where a `contextmenu` event opens the app's own right-click menu, or returns null when the
// browser's menu should open instead: with Shift held (the escape hatch to the native menu), on an
// editable field (spell check, paste), and over selected text (copy). A menu opened from the keyboard
// (the Menu key or Shift+F10) has no pointer position, so it opens under the focused element.
// Callers that get a point call `event.preventDefault()` and open their menu there.
export function contextMenuPoint(event: MouseEvent): MenuPoint | null {
	const target = event.target instanceof Element ? event.target : null
	const editable = target instanceof HTMLElement && target.isContentEditable
	if (event.shiftKey || editable || target?.closest('input, textarea, select')) {
		return null
	}
	const selection = window.getSelection()
	if (selection && selection.rangeCount > 0 && selection.toString() !== '' && target
		&& selection.getRangeAt(0).intersectsNode(target)) {
		return null
	}
	if (event.clientX === 0 && event.clientY === 0 && event.currentTarget instanceof Element) {
		const rect = event.currentTarget.getBoundingClientRect()
		return {x: rect.left + Math.min(24, rect.width / 2), y: rect.bottom}
	}
	return {x: event.clientX, y: event.clientY}
}
