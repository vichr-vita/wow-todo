import {mount} from '@vue/test-utils'
import {
	expect,
	it,
} from 'vitest'
import {createI18n} from 'vue-i18n'

import Subscription from './Subscription.vue'
import type {Subscription as SubscriptionModel} from '@/client/generated'
import en from '@/i18n/lang/en.json'

// vue-i18n compiles `en` in place, so expected text can't be read back from it.
const SUBSCRIBED_THROUGH_PROJECT = 'You watch this quest through its zone. Stopping here only silences this quest.'
const SUBSCRIBED_TASK = 'You watch this quest and get mail when it changes.'
const NOT_SUBSCRIBED_TASK = 'Watch this quest to get mail when it changes.'
const SUBSCRIBED_THROUGH_PARENT_PROJECT = 'You watch this zone through a parent zone. Stopping here silences this zone and everything in it.'
const SUBSCRIBED_PROJECT = 'You watch this zone and get mail when anything in it changes.'

const i18n = createI18n({
	legacy: false,
	locale: 'en',
	messages: {en},
})

function mountSubscription({
	modelValue,
	entity = 'task',
	entityId = 5,
}: {
	modelValue?: SubscriptionModel | null,
	entity?: NonNullable<SubscriptionModel['entity']>,
	entityId?: number,
}) {
	const tooltips: unknown[] = []
	mount(Subscription, {
		props: {
			modelValue,
			entity,
			entityId,
		},
		global: {
			plugins: [i18n],
			stubs: {XButton: {template: '<button><slot /></button>'}},
			directives: {
				tooltip: {
					mounted: (_el, binding) => {
						tooltips.push(binding.value)
					},
				},
			},
		},
	})
	return tooltips
}

it('marks a task subscription inherited from another entity', () => {
	expect(mountSubscription({modelValue: {
		id: 1,
		entity: 'project',
		entity_id: 2,
	}})).toEqual([SUBSCRIBED_THROUGH_PROJECT])
})

it('treats a subscription on the same entity as direct', () => {
	expect(mountSubscription({modelValue: {
		id: 1,
		entity: 'task',
		entity_id: 5,
	}})).toEqual([SUBSCRIBED_TASK])
})

it('marks a project subscription inherited from a parent project', () => {
	expect(mountSubscription({
		modelValue: {
			id: 1,
			entity: 'project',
			entity_id: 2,
		},
		entity: 'project',
		entityId: 7,
	})).toEqual([SUBSCRIBED_THROUGH_PARENT_PROJECT])
})

it('treats a subscription on the same project as direct', () => {
	expect(mountSubscription({
		modelValue: {
			id: 1,
			entity: 'project',
			entity_id: 7,
		},
		entity: 'project',
		entityId: 7,
	})).toEqual([SUBSCRIBED_PROJECT])
})

it('treats an undefined subscription as not subscribed', () => {
	expect(mountSubscription({modelValue: undefined})).toEqual([NOT_SUBSCRIBED_TASK])
})

it('treats a null subscription as not subscribed', () => {
	expect(mountSubscription({modelValue: null})).toEqual([NOT_SUBSCRIBED_TASK])
})
