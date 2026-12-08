import type {Locator, Page} from '@playwright/test'
import {test, expect} from '../../support/fixtures'
import {UserProjectFactory} from '../../factories/users_project'
import {TaskFactory} from '../../factories/task'
import {TaskRelationFactory} from '../../factories/task_relation'
import {UserFactory} from '../../factories/user'
import {ProjectFactory} from '../../factories/project'
import {ProjectViewFactory} from '../../factories/project_view'
import {createProjects} from './prepareProjects'
import {BucketFactory} from '../../factories/bucket'
import {TaskPositionFactory} from '../../factories/task_positions'
import {createTasksWithPriorities, createTasksWithSearch} from '../../support/filterTestHelpers'
import {workerApiRootUrl} from '../../support/apiUrl'

const questRows = (page: Page) => page.locator('.quest-log__quests ul.tasks > [data-task-id]')
const questTitles = (page: Page) => page.locator('.quest-log__quests ul.tasks > [data-task-id] .task-link')
const isListRequest = (url: URL) => url.pathname.endsWith('/projects/1/views/1/tasks')

// Asymmetric positions, so a quest dropped between two others cannot land on its own position.
async function createPositionedQuests() {
	await createProjects(1)
	await TaskFactory.create(3, {
		id: '{increment}',
		title: i => `Quest ${i}`,
		project_id: 1,
	})
	await TaskPositionFactory.seed(TaskPositionFactory.table, [
		{task_id: 1, project_view_id: 1, position: 100},
		{task_id: 2, project_view_id: 1, position: 250},
		{task_id: 3, project_view_id: 1, position: 300},
	])
}

// Presses the mouse on a quest without holding it; the native drag starts on the first move.
async function pressQuest(page: Page, row: Locator) {
	const box = (await row.boundingBox())!
	await page.mouse.move(box.x + box.width * 0.85, box.y + box.height / 2)
	await page.mouse.down()
}

async function dropOnQuest(page: Page, row: Locator) {
	const box = (await row.boundingBox())!
	await page.mouse.move(box.x + box.width * 0.85, box.y + box.height / 2, {steps: 10})
	await page.mouse.up()
}

test.describe('Project View List', () => {
	test('Should be an empty project', async ({authenticatedPage: page}) => {
		await createProjects(1)
		await page.goto('/projects/1')
		await expect(page).toHaveURL(/\/projects\/1\/1/)
		await expect(page.locator('.project-title')).toContainText('First Project')
		await expect(page.locator('.project-title-dropdown')).toBeVisible()
		await expect(page.locator('.has-text-centered.has-text-grey.is-italic').filter({hasText: 'This project is currently empty.'})).toBeVisible()
	})

	test('Should create a new task', async ({authenticatedPage: page}) => {
		await createProjects(1)
		await BucketFactory.create(2, {
			project_view_id: 4,
		})

		const newTaskTitle = 'New task'

		await page.goto('/projects/1/1')
		await page.locator('.task-add textarea').fill(newTaskTitle)
		await page.locator('.task-add textarea').press('Enter')
		await expect(page.locator('.tasks')).toContainText(newTaskTitle)
	})

	test('Should create multiple tasks from multiline input and keep their order', async ({authenticatedPage: page}) => {
		await createProjects(1)
		await BucketFactory.create(2, {
			project_view_id: 4,
		})

		const titles = ['first multi task', 'second multi task', 'third multi task', 'fourth multi task']

		await page.goto('/projects/1/1')
		await page.locator('.task-add textarea').fill(titles.join('\n'))
		await page.locator('.task-add textarea').press('Enter')

		await expect(page.locator('.tasks')).toContainText(titles[3])
		await expect(page.locator('.tasks .task .tasktext')).toContainText(titles)

		// The order must survive a reload, not only hold in memory
		await page.reload()
		await expect(page.locator('.tasks .task .tasktext')).toContainText(titles)
	})

	test('Should create subtasks from indented multiline input', async ({authenticatedPage: page}) => {
		await createProjects(1)
		await BucketFactory.create(2, {
			project_view_id: 4,
		})

		await page.goto('/projects/1/1')
		await page.locator('.task-add textarea').fill('Parent multi task\n  Sub multi task')
		await page.locator('.task-add textarea').press('Enter')

		await expect(page.locator('.tasks')).toContainText('Sub multi task')

		await page.reload()
		await expect(page.locator('ul.tasks > div > .single-task')).toBeVisible()
		await expect(page.locator('ul.tasks > div > .single-task').first()).toContainText('Parent multi task')
		await expect(page.locator('ul.tasks > div > .subtask-nested')).toBeVisible()
		await expect(page.locator('.subtask-nested')).toContainText('Sub multi task')
	})

	test('Should navigate to the task when the title is clicked', async ({authenticatedPage: page}) => {
		await createProjects(1)
		const tasks = await TaskFactory.create(5, {
			id: '{increment}',
			project_id: 1,
		})
		await page.goto('/projects/1/1')

		await page.locator('.tasks .task .tasktext').filter({hasText: tasks[0].title}).first().click()

		await expect(page).toHaveURL(new RegExp(`/tasks/${tasks[0].id}`))
	})

	test('Should send a quest\'s Undo only once when it is clicked twice', async ({authenticatedPage: page, apiContext, userToken}) => {
		await createProjects(1)
		const [task] = await TaskFactory.create(1, {id: 1, project_id: 1})
		const pageErrors: string[] = []
		page.on('pageerror', error => pageErrors.push(error.message))
		const patches: number[] = []
		page.on('response', response => {
			if (response.request().method() === 'PATCH' && response.url().includes(`/tasks/${task.id}`)) {
				patches.push(response.status())
			}
		})

		await page.goto('/projects/1/1')
		await page.locator(`.quest-log__quests [data-task-id="${task.id}"] .task-link`).click()
		await page.locator('.quest-log__action.is-complete').click()
		const undo = page.getByRole('button', {name: '[Undo]'})
		await undo.click()
		await undo.click()

		// Complete, then one Undo. A second Undo would send an unchanged patch, which gets a 304.
		await expect.poll(() => patches.length).toBeGreaterThanOrEqual(2)
		await page.waitForTimeout(500)
		expect(patches).toEqual([200, 200])
		expect(pageErrors).toEqual([])

		await page.reload()
		const stored = await apiContext.get(`/api/v1/tasks/${task.id}`, {headers: {Authorization: `Bearer ${userToken}`}})
		expect((await stored.json()).done).toBe(false)
	})

	test('Should mark overdue tasks with an icon, not only by color', async ({authenticatedPage: page}) => {
		await createProjects(1)
		const [overdue] = await TaskFactory.create(1, {
			id: 1,
			project_id: 1,
			due_date: new Date(Date.now() - 3 * 86_400_000).toISOString(),
		})
		const [future] = await TaskFactory.create(1, {
			id: 2,
			project_id: 1,
			due_date: new Date(Date.now() + 3 * 86_400_000).toISOString(),
		}, false)
		await page.goto('/projects/1/1')

		const overdueRow = page.locator('.tasks .task').filter({hasText: overdue.title})
		await expect(overdueRow.locator('.overdue-indicator svg')).toBeVisible()
		await expect(overdueRow.locator('.overdue-indicator')).toContainText('Overdue')
		await expect(page.locator('.tasks .task').filter({hasText: future.title}).locator('.overdue-indicator')).toHaveCount(0)
	})

	test('Should show the last change in the task glance tooltip', async ({authenticatedPage: page}) => {
		await createProjects(1)
		const day = 86_400_000
		const created = new Date(Date.now() - 10 * day).toISOString()
		const [changed] = await TaskFactory.create(1, {
			id: 1,
			project_id: 1,
			created,
			updated: new Date(Date.now() - 2 * day).toISOString(),
		})
		const [unchanged] = await TaskFactory.create(1, {
			id: 2,
			project_id: 1,
			created,
			updated: created,
		}, false)
		await page.goto('/projects/1/1')

		await page.locator('.tasks .task .task-link').filter({hasText: changed.title}).hover()
		const changedTooltip = page.locator('.task-glance-tooltip').filter({hasText: changed.title})
		await expect(changedTooltip.locator('.task-glance-updated')).toContainText('2 days ago')

		await page.locator('.tasks .task .task-link').filter({hasText: unchanged.title}).hover()
		const unchangedTooltip = page.locator('.task-glance-tooltip').filter({hasText: unchanged.title})
		await expect(unchangedTooltip.locator('.task-glance-created')).toBeVisible()
		await expect(unchangedTooltip.locator('.task-glance-updated')).toHaveCount(0)
	})

	test('Should not see any elements for a project which is shared read only', async ({authenticatedPage: page}) => {
		await UserFactory.create(2)
		await UserProjectFactory.create(1, {
			project_id: 2,
			user_id: 1,
			permission: 0,
		})
		const projects = await ProjectFactory.create(2, {
			owner_id: '{increment}',
		})
		await page.goto(`/projects/${projects[1].id}/`)

		await expect(page.locator('.project-title-wrapper .icon')).not.toBeVisible()
		await expect(page.locator('input.input[placeholder="Add a task…"]')).not.toBeVisible()
	})

	test('Should only show the color of a project in the navigation and not in the list view', async ({authenticatedPage: page}) => {
		const projects = await ProjectFactory.create(1, {
			id: 1,
			hex_color: '00db60',
		})
		await TaskFactory.create(10, {
			project_id: projects[0].id,
		})
		await page.goto(`/projects/${projects[0].id}/1`)

		await expect(page.locator('.menu-list li .list-menu-link .color-bubble')).toHaveCSS('background-color', 'rgb(0, 219, 96)')
		await expect(page.locator('.tasks .color-bubble')).not.toBeVisible()
	})

	test('Should paginate for > 50 tasks', async ({authenticatedPage: page}) => {
		await createProjects(1)
		const tasks = await TaskFactory.create(100, {
			id: '{increment}',
			title: i => `task${i}`,
			project_id: 1,
		})
		await page.goto('/projects/1/1')

		await expect(page.locator('.tasks')).toContainText(tasks[20].title)
		await expect(page.locator('.tasks')).not.toContainText(tasks[99].title)

		await page.locator('.card-content .pagination .pagination-link').filter({hasText: '2'}).click()

		await expect(page).toHaveURL(/\?page=2/)
		await expect(page.locator('.tasks')).toContainText(tasks[99].title)
		await expect(page.locator('.tasks')).not.toContainText(tasks[20].title)
	})

	test('Should not navigate to a negative page when clicking previous on the first page', async ({authenticatedPage: page}) => {
		await createProjects(1)
		const tasks = await TaskFactory.create(100, {
			id: '{increment}',
			title: i => `task${i}`,
			project_id: 1,
		})
		await page.goto('/projects/1/1?page=1')

		await expect(page.locator('.tasks')).toContainText(tasks[20].title)

		const previous = page.locator('.card-content .pagination .pagination-previous')
		await expect(previous).toHaveAttribute('aria-disabled', 'true')
		await previous.click({force: true})

		await expect(page).not.toHaveURL(/\?page=0/)
		await expect(page.locator('.tasks')).toContainText(tasks[20].title)
		await expect(page.locator('.global-notification.is-danger, .global-notification.error')).not.toBeVisible()
	})

	test('Should show cross-project subtasks in their own project List view', async ({authenticatedPage: page}) => {
		const projects = await createProjects(2)

		await TaskFactory.create(1, {
			id: 1,
			title: 'Parent Task in Project A',
			project_id: projects[0].id,
		}, false)
		await TaskFactory.create(1, {
			id: 2,
			title: 'Subtask in Project B',
			project_id: projects[1].id,
		}, false)

		// Make task 2 a subtask of task 1
		await TaskRelationFactory.create(1, {
			id: 1,
			task_id: 2,
			other_task_id: 1,
			relation_kind: 'subtask',
		}, false)
		await TaskRelationFactory.create(1, {
			id: 2,
			task_id: 1,
			other_task_id: 2,
			relation_kind: 'parenttask',
		}, false)

		await page.goto(`/projects/${projects[1].id}/${projects[1].views[0].id}`)

		await expect(page.locator('.tasks')).toContainText('Subtask in Project B')
	})

	test('Should show same-project subtasks under their parent', async ({authenticatedPage: page}) => {
		const projects = await createProjects(1)

		await TaskFactory.create(1, {
			id: 1,
			title: 'Parent Task',
			project_id: projects[0].id,
		}, false)
		await TaskFactory.create(1, {
			id: 2,
			title: 'Subtask Same Project',
			project_id: projects[0].id,
		}, false)

		// Make task 2 a subtask of task 1
		await TaskRelationFactory.create(1, {
			id: 1,
			task_id: 2,
			other_task_id: 1,
			relation_kind: 'subtask',
		}, false)
		await TaskRelationFactory.create(1, {
			id: 2,
			task_id: 1,
			other_task_id: 2,
			relation_kind: 'parenttask',
		}, false)

		await page.goto(`/projects/${projects[0].id}/${projects[0].views[0].id}`)

		await expect(page.locator('.tasks')).toContainText('Parent Task')
		await expect(page.locator('.tasks')).toContainText('Subtask Same Project')

		await expect(page.locator('ul.tasks > div > .single-task')).toBeVisible()
		await expect(page.locator('ul.tasks > div > .subtask-nested')).toBeVisible()
	})

	test('Should respect filter query parameter from URL', async ({authenticatedPage: page}) => {
		await createProjects(1)
		const {highPriorityTasks, lowPriorityTasks} = await createTasksWithPriorities()

		await page.goto('/projects/1/1?filter=priority%20>=%204')

		await expect(page).toHaveURL(/filter=priority/)

		// Wait for tasks to load and verify high priority tasks are visible
		await expect(page.locator('.tasks')).toContainText(highPriorityTasks[0].title, {timeout: 10000})
		await expect(page.locator('.tasks')).toContainText(highPriorityTasks[1].title)

		// Verify low priority tasks are NOT visible
		await expect(page.locator('.tasks')).not.toContainText(lowPriorityTasks[0].title)
		await expect(page.locator('.tasks')).not.toContainText(lowPriorityTasks[1].title)
	})

	test('Should respect search query parameter from URL', async ({authenticatedPage: page}) => {
		await createProjects(1)
		const {searchableTask} = await createTasksWithSearch()

		await page.goto('/projects/1/1?s=meeting')

		await expect(page).toHaveURL(/s=meeting/)

		// Wait for tasks to load and verify searchable task is visible
		await expect(page.locator('.tasks')).toContainText(searchableTask.title, {timeout: 10000})

		// Only one task should be visible (the searchable one)
		await expect(page.locator('.tasks .task')).toHaveCount(1)
	})

	test('Should search in a view with a filter when the term contains a filter operator', async ({authenticatedPage: page}) => {
		await ProjectFactory.create(1, {title: 'First Project'})
		await ProjectViewFactory.create(1, {
			id: 1,
			project_id: 1,
			view_kind: 0,
			filter: JSON.stringify({filter: 'done = false'}),
		})
		// "meeting" contains the "in" operator
		const {searchableTask} = await createTasksWithSearch()

		await page.goto('/projects/1/1')
		await expect(page.locator('.tasks')).toContainText('Regular task 1')

		await page.locator('.filter-container button').filter({hasText: 'Filters'}).click()
		await page.getByRole('tab', {name: 'Advanced', exact: true}).click()
		await page.locator('.filter-popup .filter-input .ProseMirror').fill('meeting')
		await page.locator('.filter-popup button').filter({hasText: 'Show results'}).click()

		await expect(page).toHaveURL(/s=meeting/)
		await expect(page.locator('.tasks .task')).toHaveCount(1)
		await expect(page.locator('.tasks')).toContainText(searchableTask.title)
	})

	test('Should reorder a quest with a quick mouse drag', async ({authenticatedPage: page}) => {
		await createPositionedQuests()
		await page.goto('/projects/1/1')
		await expect(questTitles(page)).toHaveText(['Quest 1', 'Quest 2', 'Quest 3'])

		const positionSaved = page.waitForResponse(r => r.url().includes('/tasks/1/position') && r.request().method() === 'PUT')
		await pressQuest(page, questRows(page).nth(0))
		await dropOnQuest(page, questRows(page).nth(1))

		await expect(questTitles(page)).toHaveText(['Quest 2', 'Quest 1', 'Quest 3'])
		expect((await positionSaved).ok()).toBe(true)
		await page.reload()
		await expect(questTitles(page)).toHaveText(['Quest 2', 'Quest 1', 'Quest 3'])
	})

	test('Should drop a quest where it was dragged when the list reloads during the press', async ({authenticatedPage: page}) => {
		await createPositionedQuests()
		await page.goto('/projects/1/1')
		await expect(questTitles(page)).toHaveText(['Quest 1', 'Quest 2', 'Quest 3'])

		// Hold the reload that follows accepting a quest until the drag's press is down.
		let releaseReload = () => {}
		const pressed = new Promise<void>(resolve => { releaseReload = resolve })
		await page.route(isListRequest, async route => {
			await pressed
			await route.continue()
		})
		const reloaded = page.waitForResponse(r => isListRequest(new URL(r.url())))
		await page.locator('.quest-log__add textarea').fill('Scout the pass')
		await page.locator('.quest-log__add textarea').press('Enter')
		await page.waitForRequest(r => isListRequest(new URL(r.url())))

		await pressQuest(page, questRows(page).filter({hasText: 'Quest 1'}))
		releaseReload()
		await reloaded
		await expect(page.locator('.global-notification')).toContainText('Quest accepted: Scout the pass')
		await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))

		const positionSaved = page.waitForResponse(r => r.url().includes('/tasks/1/position') && r.request().method() === 'PUT')
		await dropOnQuest(page, questRows(page).filter({hasText: 'Quest 2'}))

		const expected = ['Scout the pass', 'Quest 2', 'Quest 1', 'Quest 3']
		await expect(questTitles(page)).toHaveText(expected)
		expect((await positionSaved).ok()).toBe(true)
		await page.unrouteAll()
		await page.reload()
		await expect(questTitles(page)).toHaveText(expected)
	})

	test('Should keep showing new quests after a press beside the quest rows', async ({authenticatedPage: page}) => {
		await createPositionedQuests()
		await page.goto('/projects/1/1')
		await expect(questTitles(page)).toHaveText(['Quest 1', 'Quest 2', 'Quest 3'])

		// The list's left padding belongs to the sortable list but holds no row, so no drag can start there.
		const list = (await page.locator('.quest-log__quests ul.tasks').first().boundingBox())!
		const row = (await questRows(page).nth(1).boundingBox())!
		await page.mouse.click(list.x + 2, row.y + row.height / 2)

		await page.locator('.quest-log__add textarea').fill('Scout the pass')
		await page.locator('.quest-log__add textarea').press('Enter')
		await expect(page.locator('.global-notification')).toContainText('Quest accepted: Scout the pass')
		await expect(questTitles(page)).toHaveText(['Scout the pass', 'Quest 1', 'Quest 2', 'Quest 3'])
	})

	test('Should keep a new quest listed when another quest is completed while the list reloads', async ({authenticatedPage: page}) => {
		await createPositionedQuests()
		await page.goto('/projects/1/1')
		await expect(questTitles(page)).toHaveText(['Quest 1', 'Quest 2', 'Quest 3'])

		// Hold the reload that follows accepting a quest until completing another one has started,
		// so the completion interrupts it.
		const completionSent = page.waitForRequest(r => r.method() === 'PATCH' && new URL(r.url()).pathname.endsWith('/tasks/2'))
		let held = false
		await page.route(isListRequest, async route => {
			if (held) {
				await route.continue()
				return
			}
			held = true
			await completionSent
			// The interrupted request may already be aborted.
			await route.continue().catch(() => {})
		})
		const reloadStarted = page.waitForRequest(r => isListRequest(new URL(r.url())))
		await page.locator('.quest-log__add textarea').fill('Feed the gryphons')
		await page.locator('.quest-log__add textarea').press('Enter')
		await reloadStarted

		await questRows(page).filter({hasText: 'Quest 2'}).locator('.quest-check .fancy-checkbox__icon').click()
		await completionSent

		const expected = ['Feed the gryphons', 'Quest 1', 'Quest 2', 'Quest 3']
		await expect(questTitles(page)).toHaveText(expected)
		await expect(questRows(page).filter({hasText: 'Quest 2'}).locator('.tasktext')).toHaveClass(/done/)
		await page.unrouteAll()
		await page.reload()
		await expect(questTitles(page)).toHaveText(expected)
	})

	test('Should undo a completion that another client already reverted', async ({
		authenticatedPage: page,
		apiContext,
		userToken,
	}) => {
		await createProjects(1)
		const [task] = await TaskFactory.create(1, {id: 1, project_id: 1, title: 'Scout the pass'})
		const headers = {Authorization: `Bearer ${userToken}`}
		const pageErrors: string[] = []
		page.on('pageerror', error => pageErrors.push(error.message))

		await page.goto('/projects/1/1')
		await page.locator('.quest-log__quests [data-task-id]').filter({hasText: task.title}).click()
		await page.locator('.quest-log__action.is-complete').click()
		const toast = page.locator('.global-notification').filter({hasText: 'Quest completed'})
		await expect(toast).toBeVisible()

		// Reopening elsewhere makes the undo a PATCH that changes nothing, which the API answers with an empty 304.
		const reopened = await apiContext.patch(`${workerApiRootUrl()}/api/v2/tasks/${task.id}`, {
			headers: {...headers, 'Content-Type': 'application/json-patch+json'},
			data: JSON.stringify([{op: 'add', path: '/done', value: false}]),
		})
		expect(reopened.ok()).toBeTruthy()

		const undoRequest = page.waitForResponse(response =>
			response.request().method() === 'PATCH' && response.url().endsWith(`/tasks/${task.id}`))
		await toast.getByRole('button', {name: 'Undo'}).click()
		expect((await undoRequest).status()).toBe(304)

		await expect(page.locator('.quest-log__action.is-complete')).toHaveText('Complete')
		expect(pageErrors).toEqual([])
		await page.reload()
		await expect(page.locator('.quest-log__quests [data-task-id]').filter({hasText: task.title})).toBeVisible()
		const stored = await apiContext.get(`tasks/${task.id}`, {headers})
		expect((await stored.json()).done).toBe(false)
	})

	test('Should drag a quest when untracking the last tracked quest empties the sidebar mid-press', async ({authenticatedPage: page, currentUser}) => {
		await createPositionedQuests()
		await TaskFactory.seed('favorites', [{entity_id: 3, user_id: currentUser.id, kind: 1}], false)
		const errors: Error[] = []
		page.on('pageerror', error => errors.push(error))
		await page.goto('/projects/1/1')
		await expect(questTitles(page)).toHaveText(['Quest 1', 'Quest 2', 'Quest 3'])
		const trackedMenu = page.locator('nav.menu[aria-label="Tracked"]')
		await expect(trackedMenu).toBeVisible()

		// Hold the project reload that follows untracking until the drag's press is down. Its answer
		// has no tracked quests left, so the sidebar's Tracked menu and its sortable list unmount.
		const isProjectListRequest = (url: URL) => /\/api\/v[12]\/projects$/.test(url.pathname)
		let releaseReload = () => {}
		const pressed = new Promise<void>(resolve => { releaseReload = resolve })
		await page.route(isProjectListRequest, async route => {
			await pressed
			await route.continue()
		})
		const reloadSent = page.waitForRequest(r => isProjectListRequest(new URL(r.url())))
		await questRows(page).filter({hasText: 'Quest 3'}).locator('.favorite').click()
		await reloadSent

		await pressQuest(page, questRows(page).filter({hasText: 'Quest 1'}))
		releaseReload()
		await expect(trackedMenu).toHaveCount(0)

		await dropOnQuest(page, questRows(page).filter({hasText: 'Quest 2'}))

		expect(errors.map(error => error.message)).toEqual([])
		await expect(questTitles(page)).toHaveText(['Quest 2', 'Quest 1', 'Quest 3'])
	})

	test('Should throw nothing when the quest log closes during a drag', async ({authenticatedPage: page}) => {
		await createPositionedQuests()
		const errors: Error[] = []
		page.on('pageerror', error => errors.push(error))
		await page.goto('/')
		await page.locator('nav.menu a[href="/projects/1"]').click()
		await expect(questTitles(page)).toHaveText(['Quest 1', 'Quest 2', 'Quest 3'])

		// Going back mid-drag unmounts the quest log while the dragged row still carries Sortable's dragend handler.
		await pressQuest(page, questRows(page).filter({hasText: 'Quest 1'}))
		const row = (await questRows(page).filter({hasText: 'Quest 2'}).boundingBox())!
		await page.mouse.move(row.x + row.width * 0.85, row.y + row.height / 2, {steps: 5})
		await page.goBack()
		await expect(page.locator('.quest-log__quests')).toHaveCount(0)
		await page.mouse.up()

		expect(errors.map(error => error.message)).toEqual([])
	})
})
