// Bombadil specification for Wow ToDo, pinned to Bombadil 0.8.1. Run it through
// `mage test:bombadil`, which also loads every module in properties/ (see the run-bombadil
// skill). The origin must serve the SPA and proxy /api to a seeded throwaway API.
//
// Bombadil collects the properties and action generators this module exports. It resolves
// relative imports only with their `.ts` extension.
//
// Two traps in the spec language:
// - `guard.implies(now(...))` evaluates the consequent even when the guard is false. When
//   the consequent reads something that can be null, write one thunk with the guard inside
//   it and return true early.
// - A state with no available action ends the run with "no actions available" and exit
//   code 1. Keep the low-weight `Wait` in exploration.ts.
//
// Extractors and custom action handlers run inside the page, where the whole bundle is
// loaded: they can call module-scope functions and read module constants. What they keep
// between calls lives on `window` and is gone after a reload.
export {
	authentication,
} from './session.ts'
export {
	noApiServerErrors,
	noHttpErrorCodes,
	noStuckLoading,
	noUncaughtExceptions,
	noUnexpectedConsoleErrors,
	noUnhandledPromiseRejections,
} from './health.ts'
export {
	exploration,
} from './exploration.ts'
