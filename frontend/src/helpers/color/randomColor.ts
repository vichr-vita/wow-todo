// The preset dyes of the colour control (ColorPicker.vue): item quality colours, then class
// colours, as the game prints them. Each is named in en.json under input.colors.<name>.
export const DYES = [
	{name: 'poor', value: '#9d9d9d'},
	{name: 'common', value: '#ffffff'},
	{name: 'uncommon', value: '#1eff00'},
	{name: 'rare', value: '#0070dd'},
	{name: 'epic', value: '#a335ee'},
	{name: 'legendary', value: '#ff8000'},
	{name: 'artifact', value: '#e6cc80'},
	{name: 'quest', value: '#ffd100'},
	{name: 'deathKnight', value: '#c41f3b'},
	{name: 'hunter', value: '#abd473'},
	{name: 'mage', value: '#69ccf0'},
	{name: 'paladin', value: '#f58cba'},
	{name: 'rogue', value: '#fff569'},
	{name: 'warlock', value: '#9482c9'},
	{name: 'warrior', value: '#c79c6e'},
	{name: 'mana', value: '#0000ff'},
] as const

// A random preset dye for a new tag, so it starts with a named colour.
export function getRandomColorHex(): string {
	return DYES[Math.floor(Math.random() * DYES.length)].value
}
