// What the explorer may do while signed in, and how often.
//
// Destructive buttons stay allowed: the database is in memory and dies with the round,
// and delete flows are where bugs hide. Off limits are logout (each one costs a login),
// account deletion, data export and import, the admin area, and links that leave the app.
// They are matched by selector and path, never by text, so a language change keeps them.
import {
	isAction,
	type Range,
} from '@antithesishq/bombadil/actions'
import {
	actions,
	extract,
	weighted,
	type Point,
} from '@antithesishq/bombadil/browser'
import {
	back,
	clicks,
	forward,
	inputs,
	reload,
	scroll,
} from '@antithesishq/bombadil/browser/defaults/actions'
import {checkpoint, checkpointing, settleOnQuestView, watchPending} from './checkpoint.ts'
import {boardDrags, questAdds, questLogDrags, questToggles} from './questActions.ts'
import {signedIn} from './session.ts'

type Rect = {
	left: number
	top: number
	right: number
	bottom: number
}

const offLimits = extract(state => {
	const deniedPaths = /^\/(user\/settings\/(deletion|data-export|migrate)|migrate|admin)(\/|$)/
	const rects: Rect[] = []
	const add = (element: Element) => {
		const {left, top, right, bottom} = element.getBoundingClientRect()
		if (right > left && bottom > top) {
			rects.push({left, top, right, bottom})
		}
	}
	for (const element of state.document.querySelectorAll('.game-menu-logout')) {
		add(element)
	}
	for (const anchor of state.document.querySelectorAll<HTMLAnchorElement>('a[href]')) {
		if (anchor.origin !== state.window.location.origin || deniedPaths.test(anchor.pathname)) {
			add(anchor)
		}
	}
	return rects
})

const mainContent = extract(state => {
	const main = state.document.querySelector('#main-content')
	if (!main) {
		return null
	}
	const {left, top, right, bottom} = main.getBoundingClientRect()
	return {left, top, right, bottom}
})

function inside({x, y}: Point<Range>, rect: Rect | null): boolean {
	return rect !== null
		&& typeof x === 'number'
		&& typeof y === 'number'
		&& x >= rect.left
		&& x <= rect.right
		&& y >= rect.top
		&& y <= rect.bottom
}

const safeClicks = clicks.filter(action => !(isAction(action, 'Click')
	&& offLimits.current.some(rect => inside(action.Click.point, rect))))
const contentClicks = safeClicks.filter(action => isAction(action, 'Click')
	&& inside(action.Click.point, mainContent.current))
const chromeClicks = safeClicks.filter(action => !(isAction(action, 'Click')
	&& inside(action.Click.point, mainContent.current)))

// Going back onto /login while signed in makes the SPA redirect again after a varying
// delay, which made replays diverge.
const backTarget = extract(state => {
	const entries = state.navigationHistory.back
	const previous = entries[entries.length - 1]
	return previous ? new URL(previous.url).pathname : null
})
const safeBack = back.when(() => backTarget.current !== '/login')

// A state with no available action ends the run with "no actions available", which
// happens on a page that is still booting.
const idle = actions(() => ['Wait'])

// Clicks inside the main content dominate. The sidebar and header get enough weight to
// keep moving between zones. The tailored actions come from questActions.ts. A change to
// the quests on screen starts a checkpoint, `settleOnQuestView` starts one without a
// change, `watchPending` starts a watch, and while one of them runs `checkpoint` picks
// every step (see checkpoint.ts). A toast lives 3 to 10 seconds, and at weight 1 a
// 10-minute run watched none of the toasts that never closed.
const exploring = weighted([
	[48, contentClicks],
	[12, chromeClicks],
	[24, inputs],
	[60, boardDrags],
	[24, questLogDrags],
	[6, questAdds],
	[12, questToggles],
	[4, settleOnQuestView],
	[8, watchPending],
	[4, scroll],
	[4, safeBack],
	[4, forward],
	[2, reload],
	[4, idle],
]).when(() => !checkpointing())

export const exploration = weighted([
	[1, exploring],
	[1, checkpoint],
]).when(signedIn)
