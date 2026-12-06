import {QueryClient, VueQueryPlugin} from '@tanstack/vue-query'
import {describe, it, expect, vi} from 'vitest'
import {mount, flushPromises} from '@vue/test-utils'
import {createI18n} from 'vue-i18n'
import RequestPasswordReset from './RequestPasswordReset.vue'
import FormField from '@/components/input/FormField.vue'
import en from '@/i18n/lang/en.json'

const {requestResetPassword} = vi.hoisted(() => ({requestResetPassword: vi.fn()}))

vi.mock('@/client/generated', () => ({authPasswordToken: requestResetPassword}))
vi.mock('vue-router', () => ({useRouter: () => ({push: vi.fn()})}))

const i18n = createI18n({legacy: false, locale: 'en', messages: {en}})

function submitReset() {
	const errors: unknown[] = []
	const wrapper = mount(RequestPasswordReset, {
		global: {
			plugins: [i18n, [VueQueryPlugin, {queryClient: new QueryClient()}]],
			directives: {focus: {}},
			stubs: {XButton: true, FormField: true},
			config: {
				errorHandler(err) {
					errors.push(err)
				},
			},
		},
	})
	wrapper.findComponent(FormField).vm.$emit('update:modelValue', 'user@example.com')
	return wrapper.find('form').trigger('submit').then(flushPromises).then(() => ({wrapper, errors}))
}

describe('RequestPasswordReset', () => {
	it('shows the error when the request fails without a response', async () => {
		requestResetPassword.mockRejectedValue(new TypeError('Failed to fetch'))
		const {wrapper, errors} = await submitReset()

		expect(errors).toEqual([])
		expect(requestResetPassword).toHaveBeenCalledWith({body: {email: 'user@example.com'}})
		expect(wrapper.find('[role="alertdialog"]').text()).toContain('Failed to fetch')
	})

	it('answers an unknown account exactly as a sent letter', async () => {
		requestResetPassword.mockResolvedValue({data: {}})
		const sent = (await submitReset()).wrapper.find('[role="alertdialog"]').text()

		requestResetPassword.mockRejectedValue({code: 1005, message: 'The user does not exist.'})
		const unknown = (await submitReset()).wrapper.find('[role="alertdialog"]').text()

		expect(sent).toBe('If that account exists, a recovery letter is on its way.')
		expect(unknown).toBe(sent)
	})
})
