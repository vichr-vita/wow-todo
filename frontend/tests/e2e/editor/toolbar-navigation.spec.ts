import type {Page} from '@playwright/test'
import {test, expect} from '../../support/fixtures'
import {TaskFactory} from '../../factories/task'
import {ProjectFactory} from '../../factories/project'

test.describe('Editor format menu', () => {
	test.beforeEach(async () => {
		await ProjectFactory.create(1)
	})

	async function openEditor(page: Page, viewport?: {width: number, height: number}) {
		if (viewport) {
			await page.setViewportSize(viewport)
		}
		const tasks = await TaskFactory.create(1, {
			id: 1,
			description: '<p>some text</p>',
		})

		await page.goto(`/tasks/${tasks[0].id}`)
		await page.waitForLoadState('networkidle')

		const description = page.locator('.task-view .details.content.description')
		// Entering edit mode is what shows (v-show) the Format button.
		const editButton = description.locator('.tiptap button.done-edit').filter({hasText: 'Edit'})
		await expect(editButton).toBeVisible({timeout: 10000})
		await editButton.click()
		await expect(description.locator('.tiptap__editor .tiptap.ProseMirror')).toBeVisible()

		const toolbar = description.locator('.editor-toolbar')
		await expect(toolbar).toHaveAttribute('role', 'toolbar')
		const formatButton = toolbar.getByRole('button', {name: 'Format'})
		await expect(formatButton).toBeVisible()
		return {toolbar, formatButton}
	}

	test('opens from the keyboard and moves through its entries with the arrow keys', async ({authenticatedPage: page}) => {
		const {toolbar, formatButton} = await openEditor(page)

		await formatButton.focus()
		await page.keyboard.press('Enter')
		await expect(formatButton).toHaveAttribute('aria-expanded', 'true')

		const menuItems = toolbar.locator('.dropdown-menu .dropdown-item')
		await expect(menuItems.first()).toBeFocused()

		await page.keyboard.press('ArrowDown')
		await expect(menuItems.nth(1)).toBeFocused()
		await page.keyboard.press('ArrowUp')
		await expect(menuItems.first()).toBeFocused()
		await page.keyboard.press('ArrowUp')
		await expect(menuItems.last()).toBeFocused()
		await page.keyboard.press('Home')
		await expect(menuItems.first()).toBeFocused()
		await page.keyboard.press('End')
		await expect(menuItems.last()).toBeFocused()

		await page.keyboard.press('Escape')
		await expect(formatButton).toHaveAttribute('aria-expanded', 'false')
		await expect(formatButton).toBeFocused()
	})

	test('formats applied from the menu show as checked', async ({authenticatedPage: page}) => {
		const {toolbar, formatButton} = await openEditor(page)

		await formatButton.click()
		const bulletList = toolbar.locator('.dropdown-menu .dropdown-item').filter({hasText: 'Bullet list'})
		await expect(bulletList).toHaveAttribute('aria-pressed', 'false')
		await bulletList.click()

		await expect(toolbar.locator('.dropdown-menu')).toBeHidden()
		await formatButton.click()
		await expect(bulletList).toHaveAttribute('aria-pressed', 'true')
		await expect(bulletList).toHaveClass(/is-checked/)
	})

	test('every menu entry can be scrolled into view on a phone', async ({authenticatedPage: page}) => {
		const {toolbar, formatButton} = await openEditor(page, {width: 375, height: 667})

		await formatButton.click()
		const menuItems = toolbar.locator('.dropdown-menu .dropdown-item')
		await expect(menuItems.first()).toBeVisible()

		for (const item of await menuItems.all()) {
			await item.scrollIntoViewIfNeeded()
			await expect(item).toBeInViewport({ratio: 0.9})
		}
	})

	test('the menu opens below the fixed navbar', async ({authenticatedPage: page}) => {
		const {toolbar, formatButton} = await openEditor(page, {width: 375, height: 667})

		await formatButton.click()
		const menu = toolbar.locator('.dropdown-menu .dropdown-content')
		await expect(menu).toBeVisible()

		const navbarBottom = await page.locator('.navbar').evaluate(el => el.getBoundingClientRect().bottom)
		const menuTop = await menu.evaluate(el => el.getBoundingClientRect().top)
		expect(menuTop).toBeGreaterThanOrEqual(navbarBottom)
	})
})
