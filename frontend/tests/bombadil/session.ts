// The logged-in session Bombadil explores with.
//
// --cookie and --header do not log in: checkAuth() in src/stores/auth.ts reads the JWT
// from localStorage and only tries the refresh cookie when it finds an expired JWT there.
// So the session signs in through the real login form, as a custom action.
import {
	actions,
	extract,
	registerCustomAction,
} from '@antithesishq/bombadil/browser'
import {TEST_PASSWORD} from '../support/constants.ts'

// The user seed.setup.ts creates.
const USERNAME = 'bombadil'

export const session = extract(state => ({
	path: state.window.location.pathname,
	hasToken: state.window.localStorage.getItem('token') !== null,
	loginFormReady: state.document.querySelector('#loginform #username') !== null
		&& state.document.querySelector('#loginform #password') !== null,
}))

// Guard for every exploring action generator, including those in properties/.
export const signedIn = () => session.current.hasToken && session.current.path !== '/login'

// One blocking action that returns once the SPA has left /login, or after 15 seconds.
// A click followed by a varying number of waits made replays diverge, because bcrypt
// makes the login take about a second.
const signIn = registerCustomAction(
	'signIn',
	async (document, window, username: string, password: string) => {
		const fill = (selector: string, value: string) => {
			const input = document.querySelector<HTMLInputElement>(selector)
			if (!input) {
				throw new Error(`${selector} not found`)
			}
			input.focus()
			input.value = value
			input.dispatchEvent(new Event('input', {bubbles: true}))
			input.dispatchEvent(new Event('change', {bubbles: true}))
		}
		fill('#loginform #username', username)
		fill('#loginform #password', password)
		const button = document.querySelector<HTMLElement>('#loginform .login-button')
		if (!button) {
			throw new Error('login button not found')
		}
		button.click()
		const deadline = Date.now() + 15000
		while (Date.now() < deadline) {
			if (window.localStorage.getItem('token') !== null && window.location.pathname !== '/login') {
				return
			}
			await new Promise(resolve => window.setTimeout(resolve, 100))
		}
	},
)

const goToLogin = registerCustomAction('goToLogin', async (_document, window) => {
	window.location.assign('/login')
})

// Signed out, the only move is signing back in. Anything else lets the explorer
// register accounts and change the realm on the login screen.
export const authentication = actions(() => {
	if (signedIn()) {
		return []
	}
	if (session.current.path !== '/login') {
		return [goToLogin()]
	}
	if (!session.current.loginFormReady) {
		return ['Wait']
	}
	return [signIn(USERNAME, TEST_PASSWORD)]
})
