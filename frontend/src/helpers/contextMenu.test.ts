import {afterEach, describe, expect, it} from 'vitest'

import {contextMenuPoint} from './contextMenu'

function rightClick(target: Element, init: MouseEventInit = {}) {
	let point: ReturnType<typeof contextMenuPoint> = null
	target.addEventListener('contextmenu', event => { point = contextMenuPoint(event as MouseEvent) }, {once: true})
	target.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, clientX: 40, clientY: 60, ...init}))
	return point
}

describe('contextMenuPoint', () => {
	afterEach(() => {
		document.body.innerHTML = ''
		window.getSelection()?.removeAllRanges()
	})

	it('opens the app menu at the pointer', () => {
		const row = document.body.appendChild(document.createElement('div'))
		expect(rightClick(row)).toEqual({x: 40, y: 60})
	})

	it('leaves the browser menu to Shift, editable fields and selected text', () => {
		const row = document.body.appendChild(document.createElement('div'))
		expect(rightClick(row, {shiftKey: true})).toBeNull()

		const input = row.appendChild(document.createElement('input'))
		expect(rightClick(input)).toBeNull()

		const text = row.appendChild(document.createElement('span'))
		text.textContent = 'Kobold Camp Cleanup'
		window.getSelection()?.selectAllChildren(text)
		expect(rightClick(text)).toBeNull()
	})

	it('opens a keyboard-invoked menu under the focused element', () => {
		const row = document.body.appendChild(document.createElement('div'))
		row.getBoundingClientRect = () => new DOMRect(100, 200, 300, 20)
		expect(rightClick(row, {clientX: 0, clientY: 0})).toEqual({x: 124, y: 220})
	})
})
