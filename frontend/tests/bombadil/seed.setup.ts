// Seeds the world Bombadil explores, through the e2e factories. `mage test:bombadil` runs it
// with seed.config.ts before every round. The auto `apiContext` fixture truncates every table first.
import {test} from '../support/fixtures'
import {UserFactory} from '../factories/user'
import {ProjectFactory} from '../factories/project'
import {BucketFactory} from '../factories/bucket'
import {TaskFactory} from '../factories/task'
import {TaskBucketFactory} from '../factories/task_buckets'
import {TaskPositionFactory} from '../factories/task_positions'
import {LabelFactory} from '../factories/labels'
import {LabelTaskFactory} from '../factories/label_task'
import {ProjectViewFactory} from '../factories/project_view'

const ZONES = [
	'Elwynn Forest',
	'Westfall',
	'Duskwood',
]
const QUESTS = [
	'Wolves Across the Border',
	'Kobold Camp Cleanup',
	'The Fargodeep Mine',
	'Gold Dust Exchange',
	'A Fishy Peril',
	'Deliver Thomas Report',
	'Princess Must Die',
	'Collecting Kelp',
]
const BUCKETS = [
	'Available',
	'In Progress',
	'Turned In',
]
// Asymmetric, so a drag's computed midpoint never equals the dragged quest's own position.
const POSITIONS = [100, 250, 300, 420, 475, 610, 700, 845]
const DAY = 24 * 60 * 60 * 1000

// A zone's views are list, gantt, table, kanban, numbered from (zone - 1) * 4 + 1.
const VIEW_KINDS = 4
const listViewId = (zone: number) => (zone - 1) * VIEW_KINDS + 1
const kanbanViewId = (zone: number) => (zone - 1) * VIEW_KINDS + 4
// A zone's stages are numbered from (zone - 1) * 3 + 1 in the order of BUCKETS.
const bucketId = (zone: number, stage: number) => (zone - 1) * BUCKETS.length + stage + 1

test('seed the Bombadil world', async () => {
	// session.ts signs in as this user, with the factory's password.
	await UserFactory.create(1, {username: 'bombadil'})

	await ProjectFactory.create(ZONES.length, {title: (i: number) => ZONES[i - 1]})
	// New quests start in the first stage. The last stage completes the quests dropped into it.
	// Every zone but the first opens on its board, because the explorer rarely finds the
	// board behind the quest log's view menu, while the board shows its view tabs openly.
	await ProjectViewFactory.create(ZONES.length * VIEW_KINDS, {
		project_id: (i: number) => Math.ceil(i / VIEW_KINDS),
		view_kind: (i: number) => (i - 1) % VIEW_KINDS,
		position: (i: number) => i > VIEW_KINDS && i % VIEW_KINDS === 0 ? 0 : i,
		bucket_configuration_mode: (i: number) => i % VIEW_KINDS === 0 ? 1 : 0,
		default_bucket_id: (i: number) => i % VIEW_KINDS === 0 ? bucketId(i / VIEW_KINDS, 0) : 0,
		done_bucket_id: (i: number) => i % VIEW_KINDS === 0 ? bucketId(i / VIEW_KINDS, BUCKETS.length - 1) : 0,
	})

	await BucketFactory.create(ZONES.length * BUCKETS.length, {
		title: (i: number) => BUCKETS[(i - 1) % BUCKETS.length],
		project_view_id: (i: number) => kanbanViewId(Math.ceil(i / BUCKETS.length)),
	})

	// Task i is quest (i - 1) % 8 of zone ceil(i / 8). The last two of each zone are done,
	// the first is overdue and the second due in three days.
	const zoneOf = (i: number) => Math.ceil(i / QUESTS.length)
	const questOf = (i: number) => (i - 1) % QUESTS.length
	const tasks = await TaskFactory.create(ZONES.length * QUESTS.length, {
		index: (i: number) => questOf(i) + 1,
		title: (i: number) => QUESTS[questOf(i)],
		project_id: zoneOf,
		done: (i: number) => questOf(i) >= 6,
		priority: (i: number) => questOf(i) % 4,
		due_date: (i: number) => {
			switch (questOf(i)) {
				case 0: return new Date(Date.now() - 2 * DAY).toISOString()
				case 1: return new Date(Date.now() + 3 * DAY).toISOString()
				default: return null
			}
		},
	})

	await TaskPositionFactory.create(tasks.length * 2, {
		task_id: (i: number) => Math.ceil(i / 2),
		project_view_id: (i: number) => {
			const zone = zoneOf(Math.ceil(i / 2))
			return i % 2 === 1 ? listViewId(zone) : kanbanViewId(zone)
		},
		position: (i: number) => POSITIONS[questOf(Math.ceil(i / 2))],
	})

	// Open quests alternate between the first two stages, done ones sit in the last.
	await TaskBucketFactory.create(tasks.length, {
		task_id: '{increment}',
		bucket_id: (i: number) => bucketId(zoneOf(i), questOf(i) >= 6 ? BUCKETS.length - 1 : questOf(i) % 2),
		project_view_id: (i: number) => kanbanViewId(zoneOf(i)),
	})

	await LabelFactory.create(3, {
		title: (i: number) => ['Elite', 'Dungeon', 'Daily'][i - 1],
		hex_color: (i: number) => ['e8111a', '1973ff', 'ffd100'][i - 1],
	})
	// The first three quests of each zone carry one label each.
	const labelled = tasks.filter(task => task.index <= 3)
	await LabelTaskFactory.create(labelled.length, {
		task_id: (i: number) => labelled[i - 1].id,
		label_id: (i: number) => labelled[i - 1].index,
	})
})
