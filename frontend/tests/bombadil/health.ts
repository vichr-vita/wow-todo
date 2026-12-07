// Bombadil's default properties, with replacements where the defaults do not fit this app.
import {
	always,
	eventually,
	now,
} from '@antithesishq/bombadil'
import {extract} from '@antithesishq/bombadil/browser'

export {
	noHttpErrorCodes,
	noUncaughtExceptions,
	noUnhandledPromiseRejections,
} from '@antithesishq/bombadil/browser/defaults/properties'

// The default noConsoleErrors, minus a reviewed ignore list. Every entry says why it is there.
const consoleErrors = extract(state => state.console
	.filter(entry => entry.level === 'error')
	.map(entry => entry.args
		.map(arg => (typeof arg === 'string' ? arg : JSON.stringify(arg)))
		.join(' ')))

const KNOWN_CONSOLE_NOISE = [
	// dist-dev ships sw.js without the workbox directory, so registration fails on every
	// page load. Playwright hides it with `serviceWorkers: 'block'`.
	/^Error during service worker registration:/,
]

export const noUnexpectedConsoleErrors = always(() => consoleErrors.current
	.every(message => KNOWN_CONSOLE_NOISE.some(pattern => pattern.test(message))))

// The default noHttpErrorCodes only checks the document navigation, never an API call.
// Chrome keeps 250 resource timings by default, so the extractor drains the buffer.
const apiServerErrors = extract(state => {
	const performance = state.window.performance
	const failed: string[] = []
	for (const entry of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
		if (entry.responseStatus >= 500 && entry.name.includes('/api/')) {
			failed.push(`${entry.responseStatus} ${entry.name}`)
		}
	}
	performance.clearResourceTimings()
	return failed
})

export const noApiServerErrors = always(() => apiServerErrors.current.length === 0)

// `is-loading-small` on the sidebar is a size modifier that is always present, so the
// selector must not match it.
const loading = extract(state => state.document.querySelector('#main-content .loader-container.is-loading') !== null)

// A spinner in the main content goes away again.
export const noStuckLoading = always(
	now(() => loading.current).implies(eventually(() => !loading.current).within(15, 'seconds')),
)
