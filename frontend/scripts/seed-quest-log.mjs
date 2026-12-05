#!/usr/bin/env node
/* global process, console, fetch, FormData, Blob, setTimeout */
// Seeds a Vikunja instance with World of Warcraft quest-log demo data through the v1 HTTP API.
// Usage: node frontend/scripts/seed-quest-log.mjs [baseUrl]   (default http://127.0.0.1:3466)
//
// Vocabulary: zone = project, quest = task, tag = label, guild = team, party member = assignee.
// The run is resumable: every entity is looked up by title before it is created, and the
// final step (setting the display name) doubles as the "already seeded" marker.

const BASE = (process.argv[2] ?? 'http://127.0.0.1:3466').replace(/\/+$/, '')
const API = `${BASE}/api/v1`
const PASSWORD = 'questlog1234'
const MAIN = 'adventurer'
const DISPLAY_NAME = 'Varian the Adventurer'
const USERNAMES = [MAIN, 'jaina', 'thrall', 'anduin']

const HOUR = 3600e3
const now = new Date()

// ---------------------------------------------------------------- HTTP

/** Performs an API call and returns the parsed JSON plus the response headers. Throws on any non-2xx status. */
async function request(token, method, path, body, {allowFailure = false} = {}) {
	const url = `${API}${path}`
	const headers = {}
	if (token) headers.Authorization = `Bearer ${token}`
	let payload
	if (body instanceof FormData) {
		payload = body
	} else if (body !== undefined) {
		headers['Content-Type'] = 'application/json'
		payload = JSON.stringify(body)
	}
	// Unauthenticated routes (login, register) allow 10 requests per minute per IP, so wait out a 429 and retry.
	let response
	for (let attempt = 0; ; attempt++) {
		response = await fetch(url, {method, headers, body: payload})
		if (attempt >= 3) break
		if (response.status === 429) {
			const waitSeconds = Number(response.headers.get('retry-after')) || 61
			console.log(`Rate limited on ${method} ${path}, waiting ${waitSeconds}s...`)
			await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000))
		} else if (response.status === 500 && method !== 'GET') {
			// SQLite occasionally answers 500 when two writes (a mutation and its async event listeners) collide.
			console.warn(`WARNING: ${method} ${path} returned 500, retrying`)
			await new Promise((resolve) => setTimeout(resolve, 750))
		} else {
			break
		}
	}
	const text = await response.text()
	if (!response.ok) {
		if (allowFailure) return {ok: false, status: response.status, data: text}
		throw new Error(`${method} ${url} failed with ${response.status}: ${text}`)
	}
	let data = null
	if (text) {
		try {
			data = JSON.parse(text)
		} catch {
			data = text
		}
	}
	return {ok: true, status: response.status, data, headers: response.headers}
}

const get = async (token, path) => (await request(token, 'GET', path)).data
const put = async (token, path, body) => (await request(token, 'PUT', path, body)).data
const post = async (token, path, body) => (await request(token, 'POST', path, body)).data

/** Reads every page of a list endpoint. */
async function getAll(token, path) {
	const items = []
	const separator = path.includes('?') ? '&' : '?'
	for (let page = 1; ; page++) {
		const {data, headers} = await request(token, 'GET', `${path}${separator}page=${page}&per_page=50`)
		items.push(...(data ?? []))
		const totalPages = Number(headers.get('x-pagination-total-pages') ?? 1)
		if (page >= totalPages) return items
	}
}

// ---------------------------------------------------------------- users

/** Returns a token, or null when the credentials are rejected. */
async function tryLogin(username) {
	const result = await request(null, 'POST', '/login', {username, password: PASSWORD}, {allowFailure: true})
	return result.ok ? result.data.token : null
}

/** Registers the user when it does not exist yet (an existing user makes registration fail), then logs in. */
async function ensureUser(username, knownToken = null) {
	if (knownToken) return knownToken
	const registration = await request(null, 'POST', '/register', {username, email: `${username}@example.com`, password: PASSWORD}, {allowFailure: true})
	const token = await tryLogin(username)
	if (!token) throw new Error(`Could not register or log in ${username}: ${registration.ok ? 'login rejected' : `POST ${API}/register failed with ${registration.status}: ${registration.data}`}`)
	return token
}

// ---------------------------------------------------------------- content helpers

const paragraphs = (texts) => texts.map((text) => `<p>${text}</p>`).join('')

const idAlphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'
const taskItemId = () => Array.from({length: 8}, () => idAlphabet[Math.floor(Math.random() * idAlphabet.length)]).join('')

/** Renders a checklist exactly as the editor (TipTap TaskList + TaskItemWithId) serialises it. */
function checklist(items) {
	const rows = items.map(([text, checked]) => {
		const input = checked ? '<input type="checkbox" checked="checked">' : '<input type="checkbox">'
		return `<li data-checked="${checked}" data-type="taskItem" data-task-id="${taskItemId()}"><label>${input}<span></span></label><div><p>${text}</p></div></li>`
	})
	return `<ul data-type="taskList">${rows.join('')}</ul>`
}

const atHour = (dayOffset, hour) => {
	const date = new Date(now)
	date.setDate(date.getDate() + dayOffset)
	date.setHours(hour, 0, 0, 0)
	return date
}

// Quests due today get staggered times that stay in the future and inside today.
let dueTodayCount = 0
const dueToday = () => {
	const endOfToday = atHour(0, 23)
	endOfToday.setMinutes(30)
	return new Date(Math.min(now.getTime() + (1 + dueTodayCount++) * HOUR, endOfToday.getTime()))
}

// ---------------------------------------------------------------- data: zones, tags, guilds

const ZONES = [
	{key: 'elwynn', title: 'Elwynn Forest', color: '4a8f3c', description: 'Rolling green woodland around Goldshire, where every new adventurer earns their first coin.'},
	{key: 'westfall', title: 'Westfall', color: 'd9a441', description: 'Golden farmland gone to seed, haunted by scarecrows, bandits and unpaid harvest debts.'},
	{key: 'stormwind', title: 'Stormwind City', color: '3a6fd8', description: 'The bustling human capital, full of guilds, auction stalls and errands for the crown.'},
	{key: 'duskwood', title: 'Duskwood', color: '5b4a7a', description: 'A permanently dim forest where the night never lifts and the dead do not rest.'},
	{key: 'redridge', title: 'Redridge Mountains', color: 'b5452f', description: 'Red cliffs and a besieged lakeside town caught between gnolls and the Blackrock horde.'},
	{key: 'northshire', title: 'Northshire Valley', color: '7fb069', description: 'The quiet abbey valley where fresh recruits first learn to hold a sword.', parent: 'elwynn'},
	{key: 'deadmines', title: 'Deadmines (cleared)', color: '8a8a8a', description: 'A flooded mining complex whose Defias occupants have been dealt with for good.', archived: true},
]

const TAGS = [
	['Elite', 'c9a227'], ['Dungeon', '6b4c9a'], ['Raid', 'c0392b'], ['Group', '2e86c1'], ['PvP', 'a93226'],
	['Daily', '27ae60'], ['Profession', '9c7b3f'], ['Escort', '16a085'], ['Class', '8e44ad'],
]

const GUILDS = [
	{
		name: 'Knights of the Silver Hand',
		description: 'An order of paladins and their allies sworn to defend the innocent and cleanse the Scourge.',
		members: ['jaina', 'thrall', 'anduin'],
	},
	{
		name: 'Stormwind Night Watch',
		description: 'A small volunteer patrol that walks the canals and rooftops after dark.',
		members: ['anduin'],
	},
]

// zone key -> guild name / user shared with (write access)
const GUILD_SHARES = {westfall: 'Knights of the Silver Hand', duskwood: 'Knights of the Silver Hand'}
const USER_SHARES = {stormwind: 'jaina'}

const KANBAN_ZONES = ['westfall', 'duskwood']
const KANBAN_BUCKETS = ['Available', 'In Progress', 'Ready to Turn In', 'Complete']

// ---------------------------------------------------------------- data: quests
//
// Fields: zone, title, text (paragraphs), list ([[objective, checked]]), p (priority), done, fav, pct,
// tags, who (party members), due (day offset | 'today'), span ([start day offset, length in days]),
// remind (hours from now), repeat ('daily' | 'weekly'), bucket (0-3, kanban zones only).

const QUESTS = [
	// ---- Elwynn Forest
	{zone: 'elwynn', title: 'A Ledger for Goldshire', p: 1, done: true,
		text: ['The innkeeper of Goldshire has lost count of who owes him for ale. Walk the village, collect the scattered tabs and bring them back before the evening rush.']},
	{zone: 'elwynn', title: 'Thinning the Stonefield Boars', p: 2, due: 2, repeat: 'daily', tags: ['Daily'],
		text: ['Boars have trampled the Stonefield barley again. Cull enough of them to keep the harvest safe, then report to the farmer by the windmill.', 'Come back each morning; they always find their way in again.']},
	{zone: 'elwynn', title: 'The Missing Cartwheel', p: 3, due: -2, tags: ['Escort'],
		text: ['A merchant is stranded on the Elwynn road with a broken axle and no spare wheel. Find the runaway cartwheel in the ditch and see the merchant safely to Stormwind.']},
	{zone: 'elwynn', title: 'Honey for the Innkeeper', p: 0, done: true,
		text: ['The bees near the Maclure vineyards guard their honeycombs fiercely. Smoke them out gently and bring back three combs.']},
	{zone: 'elwynn', title: 'Crypt Beneath the Fargodeep', p: 4, due: 10, tags: ['Dungeon', 'Elite'], fav: true,
		text: ['Miners broke through into a forgotten crypt below the Fargodeep shaft, and something down there did not stay buried. Gather a sturdy party and clear the lower galleries.', 'Do not touch the sarcophagus at the end of the corridor.'],
		list: [['Recruit three companions', true], ['Light the entrance braziers', true], ['Defeat the Crypt Warden', false], ['Seal the lower gallery', false]]},
	{zone: 'elwynn', title: 'Letters to Westbrook Garrison', p: 0,
		text: ['Sergeant Corvin has a satchel of letters from soldiers\' families. Deliver them to the Westbrook Garrison before the weather turns.']},
	{zone: 'elwynn', title: 'Defias Scouts on the Eastvale Road', p: 3, tags: ['Group'], span: [-1, 6],
		text: ['A band of Defias scouts is mapping the logging camp\'s patrol routes. Strike first, and take their maps back to the lumber foreman.'],
		list: [['Locate the scout camp', true], ['Defeat the scout captain', false], ['Recover the patrol maps', false]]},
	{zone: 'elwynn', title: 'Herbs for the Apothecary', p: 0, tags: ['Profession'],
		text: ['The apothecary is out of peacebloom and silverleaf. Gather a bundle of each from the meadows and bring them back dry.']},
	{zone: 'elwynn', title: 'The Hollow Oak Stranger', p: 0, fav: true,
		text: ['Villagers whisper about a hooded figure who sits beneath the hollow oak every dusk and speaks to no one. Find out who they are before the rumours get out of hand.']},
	{zone: 'elwynn', title: 'Kobolds Among the Candles', p: 1, pct: 0.4,
		text: ['The tunnels under the quarry are crawling with kobolds who steal candles from any miner who gets close. Drive them out and bring back the stolen lanterns.'],
		list: [['Clear the first tunnel', true], ['Clear the second tunnel', true], ['Recover the lanterns', false]]},

	// ---- Northshire Valley
	{zone: 'northshire', title: 'Report to the Abbey Marshal', p: 0, done: true,
		text: ['Every recruit starts here. Introduce yourself to the marshal at the abbey steps and receive your first orders.']},
	{zone: 'northshire', title: 'Wolf Pups at the Mill Pond', p: 2, due: 5, tags: ['Class'],
		text: ['A pack of young wolves has grown bold enough to approach the abbey mill. Teach your class abilities on them, carefully, and keep the millers safe.']},
	{zone: 'northshire', title: 'A Brother\'s Lost Prayerbook', p: 1, done: true,
		text: ['Brother Aldric left his prayerbook somewhere in the vineyard. He is quite sure it was not stolen. Quite.']},

	// ---- Westfall
	{zone: 'westfall', title: 'The Harvest Reapers\' Debt', p: 1, done: true, bucket: 3, tags: ['Group'], who: ['jaina'],
		text: ['The old harvest golems still demand payment for decades of unpaid labour. Disable them before they march on the Sentinel Hill farmsteads.']},
	{zone: 'westfall', title: 'Scarecrows Do Not Sleep', p: 3, due: 'today', repeat: 'daily', bucket: 1, tags: ['Daily'], remind: 3, who: ['thrall'],
		text: ['The scarecrows in the Alexston fields have started to walk at night. Burn a few every evening until the farmers can sleep again.']},
	{zone: 'westfall', title: 'Gold in the Sentinel Hill Cellar', p: 4, bucket: 2, fav: true, span: [-3, 5], tags: ['Group', 'Elite'], who: ['jaina', 'anduin'],
		text: ['A smugglers\' ring is hiding stolen coin beneath the Sentinel Hill watchtower. Rally a party, find the false wall and recover what belongs to the town.', 'Expect resistance from the ringleader and at least two hired swords.'],
		list: [['Find the false wall', true], ['Defeat the ringleader', true], ['Carry the coin chest to the guardhouse', false], ['Collect the reward from the captain', false]]},
	{zone: 'westfall', title: 'Lighthouse Without a Keeper', p: 2, due: 4, bucket: 1, span: [0, 4], who: ['adventurer'],
		text: ['The Westfall lighthouse has gone dark and ships are running aground off Longshore. Find the missing keeper, or take up the lamp yourself.']},
	{zone: 'westfall', title: 'Murloc Raiders on the Longshore', p: 3, bucket: 1, pct: 0.6, span: [-2, 8], tags: ['Group'], who: ['thrall', 'anduin'],
		text: ['Murloc raiders have taken over the fishing docks and the nets are going missing. Push them back to the tide line and hold it.'],
		list: [['Clear the eastern docks', true], ['Clear the net sheds', true], ['Defeat the tide caller', false], ['Return the nets to the fishermen', false]]},
	{zone: 'westfall', title: 'The Brotherhood\'s Forge', p: 5, due: 14, bucket: 0, span: [7, 11], tags: ['Dungeon', 'Elite'], who: ['jaina', 'thrall', 'anduin'],
		text: ['Beneath the Deadmines\' old entrance, the Defias keep a forge that turns out far too many blades. Bring a full party and shut it down for good.'],
		list: [['Assemble a party of five', false], ['Breach the front gate', false], ['Destroy the forge', false]]},
	{zone: 'westfall', title: 'Salvage from the Furlbrow Farmstead', p: 0, bucket: 3, done: true, tags: ['Profession'],
		text: ['Furlbrow\'s farm still has usable tools beneath the rubble. Salvage what you can for the blacksmith.']},
	{zone: 'westfall', title: 'A Quiet Word with the Gnoll Elder', p: 2, due: 20, bucket: 0, who: ['adventurer', 'jaina'], tags: ['Escort'],
		text: ['The Riverpaw elder will talk, but only to someone who arrives unarmed. Escort a Westfall envoy to the parley and keep the peace.']},
	{zone: 'westfall', title: 'Bandit Camps in the Moonbrook Hills', p: 3, bucket: 0, span: [3, 4], tags: ['PvP'], who: ['thrall'],
		text: ['Bandit camps keep appearing in the Moonbrook hills. Scout three of them and mark their positions for the militia.'],
		list: [['Scout the north camp', false], ['Scout the ridge camp', false], ['Scout the ford camp', false]]},
	{zone: 'westfall', title: 'Stranded Wagons at Saldean\'s Farm', p: 0, bucket: 2, who: ['adventurer'],
		text: ['Three wagons are stuck in the mud outside Saldean\'s farm. Whistle up the oxen and get them rolling.']},

	// ---- Stormwind City
	{zone: 'stormwind', title: 'Papers for the Trade District', p: 1, done: true,
		text: ['The Trade District clerk needs your seal on three scrolls before you can trade freely. Bring a quill; he never has one.']},
	{zone: 'stormwind', title: 'The Cathedral Bell Rings Wrong', p: 3, due: 'today', repeat: 'weekly', tags: ['Daily'], who: ['jaina'],
		text: ['The great bell has been out of tune ever since the last storm. Climb the tower and find what is stuck in the mechanism.']},
	{zone: 'stormwind', title: 'A Fine Blade for the Champion', p: 2, tags: ['Profession'], fav: true,
		text: ['A visiting champion needs a blade forged to a very particular balance. Gather the metals, quench it in the canal, and deliver it before the tournament.'],
		list: [['Gather steel bars', true], ['Gather runic thread for the grip', false], ['Quench and polish', false]]},
	{zone: 'stormwind', title: 'Rats in the Dwarven District', p: 0, due: -1, who: ['adventurer'],
		text: ['The tunnels below the Mystic Ward are teeming with enormous rats. Clear them out before they eat the merchants\' grain.']},
	{zone: 'stormwind', title: 'Smuggler\'s Tide at the Docks', p: 4, tags: ['Group', 'PvP'], span: [1, 9], pct: 0.75, who: ['jaina', 'adventurer'],
		text: ['A smuggling ring uses the late tide to move cargo past the harbour guard. Stake out the piers over the next week and catch the lot.', 'Coordinate with the Night Watch.'],
		list: [['Mark the three docks', true], ['Follow the cargo boats', true], ['Identify the ringleader', true], ['Arrest the ringleader', false]]},
	{zone: 'stormwind', title: 'Ghosts in the Old Town Cellars', p: 3, due: 7, tags: ['Dungeon'], remind: 48, who: ['jaina', 'adventurer'],
		text: ['The cellars beneath Old Town hold a locked door nobody remembers. Something behind it has started knocking back.']},
	{zone: 'stormwind', title: 'Pigments for the Royal Portrait', p: 0, done: true, tags: ['Profession'],
		text: ['The court painter has run out of cobalt and crimson. Fetch three pots from the dye merchants in the Trade District.']},
	{zone: 'stormwind', title: 'A Toast to the Fallen Heroes', p: 0, due: 24, tags: ['Class'],
		text: ['A memorial feast will be held in the Valley of Heroes next month. Gather the guest list and send every invitation by hand.']},
	{zone: 'stormwind', title: 'The Wizard Who Lost His Cat', p: 0,
		text: ['A rather distracted wizard insists his cat is only invisible, not lost. Prove him wrong, politely.']},

	// ---- Duskwood
	{zone: 'duskwood', title: 'Candles for Darkshire', p: 2, done: true, bucket: 3, who: ['adventurer'],
		text: ['The town of Darkshire burns through candles by the dozen. Collect tallow from the abandoned farms and bring it back in sealed jars.']},
	{zone: 'duskwood', title: 'Whispers at the Raven Hill Gate', p: 3, due: 1, bucket: 1, who: ['anduin'], remind: 24,
		text: ['The Raven Hill cemetery gate swings open every night around the same hour. Hide near it and see who walks through.']},
	{zone: 'duskwood', title: 'Spiders in the Twilight Grove', p: 1, due: -3, bucket: 0, tags: ['Group'], who: ['thrall', 'jaina'], span: [-5, 3],
		text: ['A brood of giant spiders has spun webs across the Twilight Grove path. Cut them down before the traders give up on the road.']},
	{zone: 'duskwood', title: 'The Stitches Problem', p: 5, bucket: 1, fav: true, pct: 0.25, span: [0, 10], tags: ['Elite', 'Group'], who: ['jaina', 'thrall', 'anduin'],
		text: ['A towering patchwork abomination is marching toward Darkshire, one stolen limb at a time. Gather a strong party and stop it at the bridge.', 'It heals itself when you hesitate, so commit.'],
		list: [['Cut the abomination off at the bridge', true], ['Destroy the left arm', false], ['Destroy the right arm', false], ['Defeat the abomination', false]]},
	{zone: 'duskwood', title: 'Bones for the Gravedigger', p: 0, due: 9, bucket: 0, tags: ['Profession'], span: [6, 5],
		text: ['The gravedigger has been robbed of his best shovel and his bone collection. Find both, in that order.']},
	{zone: 'duskwood', title: 'The Night Market in Eastvale', p: 2, bucket: 2, tags: ['Class', 'Group'], span: [-2, 7], who: ['anduin'],
		text: ['A shadowy market sets up each night beyond the Eastvale logging camp. Learn what is on sale and who is buying.'],
		list: [['Find the market entrance', true], ['Catalogue the stalls', true], ['Trace the buyers', false]]},
	{zone: 'duskwood', title: 'A Wedding Dress from the Dead', p: 1, due: 17, bucket: 0, tags: ['Profession'],
		text: ['A seamstress in Darkshire needs lace taken from the haunted wardrobe in the Brightwood manor. She swears it is only slightly cursed.']},
	{zone: 'duskwood', title: 'The Wolves of Manor Mistmantle', p: 4, bucket: 2, span: [2, 6], tags: ['Dungeon', 'Elite'], who: ['jaina', 'adventurer'],
		text: ['The ruined Mistmantle manor is overrun with worgs, and its cellar holds a door that should stay shut. Clear the grounds and then decide whether to open it.'],
		list: [['Clear the grounds', false], ['Search the library for the cellar key', false], ['Open the cellar door', false]]},
	{zone: 'duskwood', title: 'Lanterns Along the Old Road', p: 0, done: true, bucket: 3, span: [-5, 4],
		text: ['Place six lanterns along the old road so travellers can find Darkshire in the dark.']},
	{zone: 'duskwood', title: 'A Letter Unsent', p: 0, bucket: 0, who: ['adventurer'],
		text: ['A dying soldier asked that his last letter reach his sister in Stormwind. The ink has faded, but not the promise.']},

	// ---- Redridge Mountains
	{zone: 'redridge', title: 'Supplies for Lakeshire', p: 1, done: true, tags: ['Escort'],
		text: ['Lakeshire is running short of grain, lamp oil and arrows. Escort the supply wagon up the mountain road.']},
	{zone: 'redridge', title: 'Gnoll Warbands on the Ridge', p: 3, due: -6, tags: ['Group'],
		text: ['Gnoll warbands are massing above the lake. Scout their numbers and report to the watch commander before the first assault.']},
	{zone: 'redridge', title: 'The Lake Monster', p: 4, tags: ['Elite', 'Group'],
		text: ['Something enormous has been pulling boats beneath the surface of Lake Everstill. Find out what, and whether it can be bargained with.']},
	{zone: 'redridge', title: 'A Signal from the Tower', p: 2, due: 'today',
		text: ['The old signal tower above the lake has fallen silent. Climb it, relight the beacon and send word to Stormwind.']},
	{zone: 'redridge', title: 'Stonemason\'s Lament', p: 0, due: 3, remind: 72, fav: true, tags: ['Profession'],
		text: ['The Stonemason\'s guild lost a shipment of granite to a rockslide. Locate the stone and arrange its recovery.']},
	{zone: 'redridge', title: 'Bridge at Three Corners', p: 3, pct: 0.5, span: [4, 12], tags: ['Escort'],
		text: ['The Three Corners bridge is half-built and the crossing is dangerous. Guard the engineers for the next two weeks.'],
		list: [['Reinforce the north pylon', true], ['Guard the south pylon', false], ['Escort the engineers home', false]]},
	{zone: 'redridge', title: 'Whispers from the Blackrock Spire', p: 5, due: 12, tags: ['Raid', 'Elite'],
		text: ['Rumours speak of a dragon-haunted citadel above the mountain pass. Gather proof and send it to Stormwind\'s war council.']},
	{zone: 'redridge', title: 'Orchard of Embers', p: 0, due: 27, tags: ['Daily'],
		text: ['The orchard burns each night and grows back each morning. Find out why.']},
	{zone: 'redridge', title: 'Blessing of the Quiet Shore', p: 0, done: true,
		text: ['Bless the shoreline at dawn and the fishermen will have a good season. Bring a clean cup.'],
		list: [['Collect lake water', true], ['Speak the blessing', true]]},
]

// parent -> child, and symmetric "related" pairs (task titles)
const SUBTASKS = [
	['Gold in the Sentinel Hill Cellar', 'Murloc Raiders on the Longshore'],
	['The Stitches Problem', 'The Night Market in Eastvale'],
	['Smuggler\'s Tide at the Docks', 'Ghosts in the Old Town Cellars'],
]
const RELATED = [
	['Crypt Beneath the Fargodeep', 'The Wolves of Manor Mistmantle'],
	['Murloc Raiders on the Longshore', 'Spiders in the Twilight Grove'],
]

// task title -> [[author, comment html]]
const COMMENTS = {
	'Gold in the Sentinel Hill Cellar': [
		['jaina', '<p>The false wall is behind the third barrel. Knock twice and stand back.</p>'],
		['thrall', '<p>I can hold the stairs while you carry the chest up.</p>'],
	],
	'Murloc Raiders on the Longshore': [
		['anduin', '<p>The tide caller only shows up after the second wave of raiders. Save your cooldowns.</p>'],
		['adventurer', '<p>Good tip. Meet at the eastern dock at dawn.</p>'],
	],
	'The Stitches Problem': [
		['thrall', '<p>It really does heal if you stop attacking. Keep the pressure on.</p>'],
		['anduin', '<p>I will take the left arm; somebody else takes the right.</p>'],
	],
	'Smuggler\'s Tide at the Docks': [
		['jaina', '<p>The Night Watch confirmed the second pier. I will bring a signal lantern.</p>'],
		['adventurer', '<p>Excellent. I will shadow the cargo boat from the canal side.</p>'],
	],
	'The Night Market in Eastvale': [
		['anduin', '<p>Counted nine stalls so far, and only three have a visible banner.</p>'],
		['adventurer', '<p>Please sketch the stall layout so we can compare with last week.</p>'],
	],
}

const ATTACHMENTS = {
	'Gold in the Sentinel Hill Cellar': ['party-notes.txt', 'Sentinel Hill cellar run\n- Door 1: rogue picks the lock\n- Door 2: barrels stacked three high\n- Reward chest: bring a sturdy sack\n'],
	'The Stitches Problem': ['bridge-plan.txt', 'Stitches defence\n- Archers on the north rail\n- Melee at the bridge\n- Healers behind the lamp post\n'],
}

// ---------------------------------------------------------------- seeding steps

const summary = {users: 0, zones: 0, quests: 0, tags: 0, guilds: 0, filters: 0}

async function ensureLabels(token) {
	const existing = await getAll(token, '/labels')
	const byTitle = new Map(existing.map((label) => [label.title, label]))
	for (const [title, color] of TAGS) {
		if (!byTitle.has(title)) byTitle.set(title, await put(token, '/labels', {title, hex_color: color}))
	}
	return byTitle
}

async function ensureZones(token) {
	const existing = await getAll(token, '/projects?is_archived=true')
	const byKey = new Map()
	const byTitle = new Map(existing.filter((project) => project.id > 0).map((project) => [project.title, project]))
	for (const zone of ZONES) {
		let project = byTitle.get(zone.title)
		if (!project) {
			const body = {title: zone.title, description: zone.description, hex_color: zone.color}
			if (zone.parent) body.parent_project_id = byKey.get(zone.parent).id
			project = await put(token, '/projects', body)
		}
		byKey.set(zone.key, project)
	}
	return byKey
}

async function archiveZones(token, zones) {
	for (const zone of ZONES.filter((candidate) => candidate.archived)) {
		const project = zones.get(zone.key)
		if (project.is_archived) continue
		const updated = await post(token, `/projects/${project.id}`, {
			title: zone.title, description: zone.description, hex_color: zone.color, is_archived: true,
		})
		zones.set(zone.key, updated)
	}
}

async function ensureGuilds(token) {
	const existing = await getAll(token, '/teams')
	const guilds = new Map()
	for (const guild of GUILDS) {
		let team = existing.find((candidate) => candidate.name === guild.name)
		if (!team) team = await put(token, '/teams', {name: guild.name, description: guild.description})
		const members = new Set((team.members ?? []).map((member) => member.username))
		for (const username of guild.members) {
			if (!members.has(username)) await put(token, `/teams/${team.id}/members`, {username, admin: false})
		}
		guilds.set(guild.name, team)
	}
	return guilds
}

async function ensureShares(token, zones, guilds) {
	for (const [zoneKey, guildName] of Object.entries(GUILD_SHARES)) {
		const project = zones.get(zoneKey)
		const shared = await get(token, `/projects/${project.id}/teams`)
		const team = guilds.get(guildName)
		if (!(shared ?? []).some((entry) => entry.id === team.id)) {
			await put(token, `/projects/${project.id}/teams`, {team_id: team.id, permission: 1})
		}
	}
	for (const [zoneKey, username] of Object.entries(USER_SHARES)) {
		const project = zones.get(zoneKey)
		const shared = await get(token, `/projects/${project.id}/users`)
		if (!(shared ?? []).some((entry) => entry.username === username)) {
			await put(token, `/projects/${project.id}/users`, {username, permission: 1})
		}
	}
}

/**
 * Prepares a zone's kanban view: views own the buckets, tasks sit in a bucket per view.
 * Returns the bucket ids in KANBAN_BUCKETS order.
 */
async function ensureKanban(token, project) {
	const views = await get(token, `/projects/${project.id}/views`)
	const view = views.find((candidate) => candidate.view_kind === 'kanban')
	if (!view) throw new Error(`Zone ${project.title} has no kanban view`)
	const bucketsPath = `/projects/${project.id}/views/${view.id}/buckets`
	const buckets = (await get(token, bucketsPath)).sort((left, right) => left.position - right.position)
	const byTitle = new Map(buckets.map((bucket) => [bucket.title, bucket]))

	// Rename the server's default buckets (first, second, last) instead of adding duplicates.
	const renames = [[buckets[0], 'Available', 1000], [buckets[1], 'In Progress', 2000], [buckets[buckets.length - 1], 'Complete', 4000]]
	for (const [bucket, title, position] of renames) {
		if (!bucket || byTitle.has(title) || bucket.title === title) continue
		if (KANBAN_BUCKETS.includes(bucket.title)) continue
		const updated = await post(token, `${bucketsPath}/${bucket.id}`, {title, position, limit: bucket.limit ?? 0})
		byTitle.delete(bucket.title)
		byTitle.set(title, {...bucket, ...updated, title})
	}
	if (!byTitle.has('Ready to Turn In')) {
		byTitle.set('Ready to Turn In', await put(token, bucketsPath, {title: 'Ready to Turn In', position: 3000}))
	}
	for (const title of KANBAN_BUCKETS) {
		if (!byTitle.has(title)) throw new Error(`Bucket "${title}" missing in ${project.title}`)
	}
	const ids = KANBAN_BUCKETS.map((title) => byTitle.get(title).id)
	if (view.done_bucket_id !== ids[3]) {
		await post(token, `/projects/${project.id}/views/${view.id}`, {...view, done_bucket_id: ids[3], default_bucket_id: ids[0]})
	}
	return ids
}

function questFields(quest, bucketIds) {
	const description = paragraphs(quest.text) + (quest.list ? checklist(quest.list) : '')
	const fields = {title: quest.title, description, priority: quest.p ?? 0, done: Boolean(quest.done)}
	if (quest.due !== undefined) {
		fields.due_date = (quest.due === 'today' ? dueToday() : atHour(quest.due, 17)).toISOString()
	}
	if (quest.span) {
		const [startOffset, length] = quest.span
		fields.start_date = atHour(startOffset, 9).toISOString()
		fields.end_date = atHour(startOffset + length, 18).toISOString()
	}
	if (quest.pct !== undefined) fields.percent_done = quest.pct
	if (quest.remind !== undefined) fields.reminders = [{reminder: new Date(now.getTime() + quest.remind * HOUR).toISOString(), relative_period: 0, relative_to: ''}]
	if (quest.repeat) fields.repeat_after = quest.repeat === 'daily' ? 86400 : 604800
	if (quest.fav) fields.is_favorite = true
	if (bucketIds) fields.bucket_id = bucketIds[quest.done ? 3 : (quest.bucket ?? 0)]
	return fields
}

/** Creates all quests as `adventurer`, then attaches tags and party members. Returns title -> task. */
async function ensureQuests(token, zones, labels, userIds, bucketIdsByZone) {
	const tasksByTitle = new Map()
	for (const zone of ZONES.filter((candidate) => !candidate.archived)) {
		const project = zones.get(zone.key)
		const existing = new Map((await getAll(token, `/projects/${project.id}/tasks`)).map((task) => [task.title, task]))
		for (const quest of QUESTS.filter((candidate) => candidate.zone === zone.key)) {
			let task = existing.get(quest.title)
			if (!task) task = await put(token, `/projects/${project.id}/tasks`, questFields(quest, bucketIdsByZone.get(zone.key)))
			// A fresh task from PUT has no labels or assignees; an existing one reports what it already has.
			const haveLabels = new Set((task.labels ?? []).map((label) => label.title))
			const haveAssignees = new Set((task.assignees ?? []).map((assignee) => assignee.username))
			for (const tag of quest.tags ?? []) {
				if (!haveLabels.has(tag)) await put(token, `/tasks/${task.id}/labels`, {label_id: labels.get(tag).id})
			}
			for (const username of quest.who ?? []) {
				if (!haveAssignees.has(username)) await put(token, `/tasks/${task.id}/assignees`, {user_id: userIds.get(username)})
			}
			tasksByTitle.set(quest.title, task)
			summary.quests += 1
		}
	}
	return tasksByTitle
}

async function ensureRelations(token, tasks) {
	const relationKinds = async (task) => (await get(token, `/tasks/${task.id}`)).related_tasks ?? {}
	const link = async (from, to, kind) => {
		const have = await relationKinds(tasks.get(from))
		if ((have[kind] ?? []).some((other) => other.id === tasks.get(to).id)) return
		await put(token, `/tasks/${tasks.get(from).id}/relations`, {other_task_id: tasks.get(to).id, relation_kind: kind})
	}
	for (const [parent, child] of SUBTASKS) await link(parent, child, 'subtask')
	for (const [left, right] of RELATED) await link(left, right, 'related')
}

async function ensureComments(tokens, tasks) {
	for (const [title, entries] of Object.entries(COMMENTS)) {
		const task = tasks.get(title)
		const have = await get(tokens.get(MAIN), `/tasks/${task.id}/comments`)
		const texts = new Set((have ?? []).map((comment) => comment.comment))
		for (const [author, html] of entries) {
			if (!texts.has(html)) await put(tokens.get(author), `/tasks/${task.id}/comments`, {comment: html})
		}
	}
}

async function ensureAttachments(token, tasks) {
	for (const [title, [fileName, content]] of Object.entries(ATTACHMENTS)) {
		try {
			const task = tasks.get(title)
			const have = await get(token, `/tasks/${task.id}/attachments`)
			if ((have ?? []).some((attachment) => attachment.file?.name === fileName)) continue
			const form = new FormData()
			form.append('files', new Blob([content], {type: 'text/plain'}), fileName)
			await request(token, 'PUT', `/tasks/${task.id}/attachments`, form)
		} catch (error) {
			console.warn(`WARNING: attachment upload for "${title}" failed, continuing: ${error.message}`)
		}
	}
}

async function ensureFilters(token, labels) {
	const dungeon = labels.get('Dungeon').id
	const wanted = [
		['Dungeon runs', 'Every open quest tagged Dungeon.', `done = false && labels in ${dungeon}`],
		['Due this week', 'Open quests due within the next seven days.', 'done = false && due_date > now && due_date < now+7d'],
		['Trivial and done', 'Finished quests of low priority.', 'done = true && priority = 1'],
	]
	// Saved filters surface in the project list as pseudo projects with ids below -1.
	const projects = await getAll(token, '/projects')
	for (const [title, description, filter] of wanted) {
		if (!projects.some((project) => project.id < -1 && project.title === title)) {
			await put(token, '/filters', {title, description, filters: {filter, filter_include_nulls: false}})
		}
		summary.filters += 1
	}
}

async function applyProfile(token, zones) {
	const user = await get(token, '/user')
	const settings = {...user.settings, name: DISPLAY_NAME, default_project_id: zones.get('elwynn').id}
	await post(token, '/user/settings/general', settings)
}

// ---------------------------------------------------------------- main

async function main() {
	const probeToken = await tryLogin(MAIN)
	if (probeToken) {
		const user = await get(probeToken, '/user')
		if (user.settings?.name === DISPLAY_NAME) {
			console.log(`Database at ${BASE} is already seeded (log in as ${MAIN} / ${PASSWORD}). Nothing created.`)
			return
		}
		console.log(`Found a partly seeded database at ${BASE}, resuming.`)
	}

	const tokens = new Map()
	const userIds = new Map()
	for (const username of USERNAMES) {
		tokens.set(username, await ensureUser(username, username === MAIN ? probeToken : null))
		userIds.set(username, (await get(tokens.get(username), '/user')).id)
		summary.users += 1
	}
	const token = tokens.get(MAIN)

	const labels = await ensureLabels(token)
	summary.tags = labels.size
	const zones = await ensureZones(token)
	summary.zones = zones.size
	const guilds = await ensureGuilds(token)
	summary.guilds = guilds.size
	await ensureShares(token, zones, guilds)

	const bucketIdsByZone = new Map()
	for (const zoneKey of KANBAN_ZONES) bucketIdsByZone.set(zoneKey, await ensureKanban(token, zones.get(zoneKey)))

	const tasks = await ensureQuests(token, zones, labels, userIds, bucketIdsByZone)
	await ensureRelations(token, tasks)
	await ensureComments(tokens, tasks)
	await ensureAttachments(token, tasks)
	await ensureFilters(token, labels)
	await archiveZones(token, zones)
	await applyProfile(token, zones)

	console.log('Seeded the quest log:')
	console.log(`  users:  ${summary.users}`)
	console.log(`  zones:  ${summary.zones} (including one child and one archived)`)
	console.log(`  quests: ${summary.quests}`)
	console.log(`  tags:   ${summary.tags}`)
	console.log(`  guilds: ${summary.guilds}`)
	console.log(`  saved filters: ${summary.filters}`)
	console.log(`Login: ${MAIN} / ${PASSWORD}`)
}

main().catch((error) => {
	console.error(error.message)
	process.exit(1)
})
