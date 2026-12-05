import {useStorage} from '@vueuse/core'

// Classic interface sounds, extracted locally to frontend/public/wow/sounds
// (see frontend/scripts/wow-assets/README.md). Call playSound from the handler of
// the user action it belongs to, or mark an element with data-sound="<name>".
export type WowSound =
	| 'quest-accept'
	| 'quest-complete'
	| 'quest-abandon'
	| 'quest-update'
	| 'quest-log-open'
	| 'quest-log-close'
	| 'menu-open'
	| 'menu-close'
	| 'window-open'
	| 'window-close'
	| 'tab'
	| 'click'
	| 'button'
	| 'page-turn'
	| 'pickup'
	| 'drop'
	| 'error'
	| 'tell'
	| 'login'
	| 'enter-world'

// Persisted per browser, so the choice also holds on the login screen. Logging out
// clears the rest of localStorage and keeps this key.
export const SOUND_MUTED_KEY = 'wow-sound-muted'
export const soundMuted = useStorage(SOUND_MUTED_KEY, false)

const players = new Map<WowSound, HTMLAudioElement>()
const SAME_ACTION_WINDOW_MS = 80
let lastPlayedAt = -Infinity

export function playSound(name: WowSound) {
	if (soundMuted.value) {
		return
	}

	// One action plays one sound: when several handlers react to the same click,
	// the first (most specific) one wins.
	const now = performance.now()
	if (now - lastPlayedAt < SAME_ACTION_WINDOW_MS) {
		return
	}
	lastPlayedAt = now

	let player = players.get(name)
	if (!player) {
		player = new Audio(`/wow/sounds/${name}.ogg`)
		player.volume = 0.6
		players.set(name, player)
	}
	player.currentTime = 0
	// play() rejects when the browser blocks audio before the first interaction or when
	// the assets were never extracted. Sound is decoration, so the action carries on.
	player.play()?.catch(() => {})
}

// Plays the sound named by the closest data-sound attribute of a clicked element.
// It listens in the capture phase, so a sound bound to the element's state
// (`open ? 'menu-close' : 'menu-open'`) is read before the click handler changes that state.
export function setupSoundAttributes() {
	document.addEventListener('click', event => {
		const element = event.target instanceof Element
			? event.target.closest<HTMLElement>('[data-sound]')
			: null
		if (element?.dataset.sound) {
			playSound(element.dataset.sound as WowSound)
		}
	}, {capture: true})
}
