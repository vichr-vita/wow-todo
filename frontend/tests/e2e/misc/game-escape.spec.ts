import type {Page} from '@playwright/test'
import {test, expect} from '../../support/fixtures'
import {openTaskActions} from '../../support/taskDetail'
import {ProjectFactory} from '../../factories/project'
import {TaskFactory} from '../../factories/task'
import {createDefaultViews} from '../project/prepareProjects'

async function openTask(page: Page) {
	const [project] = await ProjectFactory.create(1)
	await createDefaultViews(project.id)
	const [task] = await TaskFactory.create(1, {project_id: project.id})
	await page.goto(`/tasks/${task.id}`)
	return task
}

test.describe('Escape in the game UI', () => {
	test('an open menu closes on Escape even when its trigger lost focus', async ({authenticatedPage: page}) => {
		const task = await openTask(page)
		const menu = await openTaskActions(page)
		await expect(menu).toBeVisible()
		await page.evaluate(() => (document.activeElement as HTMLElement).blur())

		await page.keyboard.press('Escape')

		await expect(menu).toBeHidden()
		await expect(page).toHaveURL(new RegExp(`/tasks/${task.id}$`))
	})

	test('Escape right after closing a menu does not recurse while it fades out', async ({authenticatedPage: page}) => {
		const task = await openTask(page)
		const pageErrors: Error[] = []
		page.on('pageerror', error => pageErrors.push(error))
		const menu = await openTaskActions(page)
		await expect(menu).toBeVisible()

		// The menu stays visible for its ~150 ms fade-out after the trigger closes it.
		await page.locator('[data-cy="taskDetail.moreActions"]').click()
		await page.keyboard.press('Escape')

		// The menu is already closed, so this Escape closes the quest's window instead.
		await expect(menu).toBeHidden()
		expect(pageErrors.map(error => error.message)).toEqual([])
		await expect(page).not.toHaveURL(new RegExp(`/tasks/${task.id}$`))
	})

	test('Escape with no window or menu open opens the Main Menu', async ({authenticatedPage: page}) => {
		await page.goto('/')
		await expect(page.locator('.menu-container')).toBeVisible()
		await page.locator('body').click({position: {x: 1, y: 1}})

		await page.keyboard.press('Escape')

		await expect(page.locator('.game-menu .dropdown-menu')).toBeVisible()
		await expect(page.locator('.game-menu .player-frame')).toHaveAttribute('aria-expanded', 'true')
	})
})
