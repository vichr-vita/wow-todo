import {relativeLuminance} from './colorIsDark'

// Text on the dark frames needs this luminance for about 8:1 contrast against black.
const MIN_LUMINANCE = 0.35

// Lightens a hex colour toward white just enough to read as text on a dark frame, keeping
// its hue, the way class colours stay bright in the guild roster. Used for tag names.
export function readableOnDark(hex: string): string {
	const value = parseInt(hex.replace('#', '').slice(0, 6), 16)
	if (Number.isNaN(value)) {
		return hex
	}
	const channels = [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]
	for (let mix = 0; mix <= 1; mix += .05) {
		const [r, g, b] = channels.map(c => Math.round(c + (255 - c) * mix))
		if (relativeLuminance(r, g, b) >= MIN_LUMINANCE) {
			return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join('')
		}
	}
	return '#ffffff'
}
