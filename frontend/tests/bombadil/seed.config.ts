// Playwright config that only runs the Bombadil seed. Kept outside playwright.config.ts,
// whose testDir is tests/e2e, so the e2e suite never runs the seed.
import {defineConfig} from '@playwright/test'

export default defineConfig({
	testDir: '.',
	testMatch: 'seed.setup.ts',
	workers: 1,
	reporter: 'list',
})
