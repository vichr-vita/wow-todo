// Checkpoints: short forced action sequences that put the app in a state a property can
// compare with an earlier one.
//
//   settle -> Reload -> awaitReload    what a view shows is what the server stored
//   settle -> visit(link) -> settle    two views agree about the same quests, and the
//                                      view reached is checked against a reload in turn
//   drag   -> settle -> ...            a drag is checked before anything else happens
//   change -> settle -> ...            so is every change to the quests a view shows
//   watch  -> watch -> ...             a spinner or toast gets 16 seconds to go away
//
// While a sequence runs, exploration.ts offers nothing else, so every step lands in the
// state the property expects. A property reads `lastAction` through the predicates below
// to find out where in a sequence it is, and holds vacuously when the sequence it guards
// was not the one taken.
import {isAction} from '@antithesishq/bombadil/actions'
import {
	actions,
	extract,
	registerCustomAction,
	weighted,
	type Action,
} from '@antithesishq/bombadil/browser'
import {lastAction} from '@antithesishq/bombadil/browser/defaults/actions'
import {onQuestView, questsShown, SPINNER, TOAST, type Page} from './models.ts'

const IDLE_MILLIS = 800
const GIVE_UP_MILLIS = 8000

// Returns once no request has finished for IDLE_MILLIS, so optimistic writes and the
// refetches they trigger have reached the page. Gives up after GIVE_UP_MILLIS, and
// Bombadil itself moves on from an action after about 5 seconds.
async function networkIdle(window: Window) {
	const finishedRequests = () => window.performance.getEntriesByType('resource').length
	const start = Date.now()
	let seen = finishedRequests()
	let idleSince = start
	while (Date.now() - start < GIVE_UP_MILLIS) {
		await new Promise(resolve => window.setTimeout(resolve, 100))
		if (finishedRequests() !== seen) {
			seen = finishedRequests()
			idleSince = Date.now()
		} else if (Date.now() - idleSince >= IDLE_MILLIS) {
			return
		}
	}
}

// What the page remembers from one state to the next: the quests last seen at this URL,
// and whether they changed since the last settle. A reload wipes it with the window, and
// a reloaded view has nothing unchecked.
type QuestWatch = {
	url: string
	quests: string
	unsettled: boolean
}

// Notes the quests on screen and returns the watch, or null away from the quest views.
function watchQuests(page: Page): QuestWatch | null {
	const window = page.window as Window & {__bombadilQuestWatch?: QuestWatch}
	const url = window.location.pathname + window.location.search
	const quests = questsShown(page)
	if (quests === null) {
		return null
	}
	const watch = window.__bombadilQuestWatch
	if (!watch || watch.url !== url) {
		return window.__bombadilQuestWatch = {url, quests, unsettled: false}
	}
	if (watch.quests !== quests) {
		watch.quests = quests
		watch.unsettled = true
	}
	return watch
}

// A click, a keystroke or a drag changed the quests on screen and no settle has followed.
const questsChanged = extract(state => watchQuests(state)?.unsettled ?? false)

const settle = registerCustomAction('settle', async (document, window) => {
	await networkIdle(window)
	const watch = watchQuests({document, window})
	if (watch) {
		watch.unsettled = false
	}
})

// Runs after every Reload and returns once the reloaded app has drawn, so the next
// captured state is the reloaded view and not a half-booted page.
const awaitReload = registerCustomAction('awaitReload', async (document, window) => {
	const deadline = Date.now() + GIVE_UP_MILLIS
	while (document.querySelector('#main-content') === null && Date.now() < deadline) {
		await new Promise(resolve => window.setTimeout(resolve, 100))
	}
	await networkIdle(window)
})

// Follows an in-app link the way a click does, without a page load, and waits for the
// target view. The page keeps its query cache, so a stale cache shows.
const visit = registerCustomAction('visit', async (document, window, href: string) => {
	const link = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')]
		.find(anchor => anchor.getAttribute('href') === href)
	if (!link) {
		throw new Error(`no link to ${href}`)
	}
	link.click()
	await networkIdle(window)
})

// Where a checkpoint may go from here. `near` holds the views a property can compare
// with the current one: the zone's other views and the Overview. `far` holds the zones in
// the sidebar.
const viewLinks = extract(state => {
	const hrefs = (selector: string) => [...new Set([...state.document.querySelectorAll(selector)]
		.map(link => link.getAttribute('href'))
		.filter(href => href !== null && href !== state.window.location.pathname))] as string[]
	return {
		near: hrefs('.switch-view a.switch-view-button:not(.is-active), aside.menu-container .top-menu menu a[href="/"]'),
		far: hrefs('aside.menu-container a.list-menu-link'),
	}
})

function isCustom(action: Action | null, name: string): boolean {
	return typeof action === 'object' && action !== null && 'Custom' in action && action.Custom.name === name
}

// The state is settled: a property may take it as the "before" of a comparison.
export const settled = () => isCustom(lastAction.current, 'settle')
export const reloaded = () => lastAction.current === 'Reload'
export const reloadAwaited = () => isCustom(lastAction.current, 'awaitReload')
export const visited = () => isCustom(lastAction.current, 'visit')
// A real mouse drag, or a custom drag action (their names start with "drag").
export const dragged = () => {
	const action = lastAction.current
	return typeof action === 'object' && action !== null
		&& (isAction(action, 'MouseDrag') || ('Custom' in action && action.Custom.name.startsWith('drag')))
}

// The explorer reloads or leaves a page within seconds, and noStuckLoading and
// toastsDisappear need 15 seconds to tell that something is stuck. A watch keeps the page
// as it is until the spinners and toasts are gone, or for a little longer than that.
// Bombadil gives up on an action after about 5 seconds, so a watch is a run of short steps.
const WATCH_MILLIS = 16_000
const WATCH_STEP_MILLIS = 3_000
const PENDING = `${SPINNER}, ${TOAST}`

type WatchClock = {
	__bombadilWatchUntil?: number
}

const watch = registerCustomAction('watch', async (document, window) => {
	const clock = window as Window & WatchClock
	const now = Date.now()
	const until = clock.__bombadilWatchUntil !== undefined && clock.__bombadilWatchUntil > now
		? clock.__bombadilWatchUntil
		: now + WATCH_MILLIS
	clock.__bombadilWatchUntil = until
	const stepEnd = Math.min(until, now + WATCH_STEP_MILLIS)
	while (document.querySelector(PENDING) !== null && Date.now() < stepEnd) {
		await new Promise(resolve => window.setTimeout(resolve, 250))
	}
})

const watchState = extract(state => {
	const until = (state.window as Window & WatchClock).__bombadilWatchUntil
	const pending = state.document.querySelector(PENDING) !== null
	return {pending, watching: pending && until !== undefined && Date.now() < until}
})

// True while a sequence is running and exploration has to wait.
export const checkpointing = () => settled() || reloaded() || visited() || dragged() || questsChanged.current || watchState.current.watching

// The forced next step of a running sequence.
const afterSettle = weighted([
	[2, 'Reload'],
	[2, actions(() => viewLinks.current.near.map(href => visit(href)))],
	[1, actions(() => viewLinks.current.far.map(href => visit(href)))],
]).when(settled)
const afterReload = actions(() => [awaitReload()]).when(reloaded)
// The explorer leaves a view it only arrived at within a few actions, so without this
// settle a 10-minute run reloaded a settled Overview once.
const afterVisit = actions(() => [settle()]).when(visited)
const afterChange = actions(() => [settle()]).when(() => !settled() && !reloaded() && !visited() && (dragged() || questsChanged.current))
const afterWatch = actions(() => [watch()]).when(() => watchState.current.watching)
export const checkpoint = weighted([
	[1, afterSettle],
	[1, afterReload],
	[1, afterVisit],
	[1, afterChange],
	[1, afterWatch],
])

// Starts a sequence. exploration.ts gives it a weight.
export const settleOnQuestView = actions(() => [settle()]).when(onQuestView)
// Starts a watch while a spinner or a toast is on screen.
export const watchPending = actions(() => [watch()]).when(() => watchState.current.pending)
