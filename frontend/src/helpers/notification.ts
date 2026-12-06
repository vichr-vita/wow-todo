import type {DatabaseNotification, User, Task, Project, Team} from '@/client/generated'
import type {RouteLocationRaw} from 'vue-router'
import {getDisplayName} from '@/helpers/user'
import {getTaskIdentifier} from '@/helpers/task'
import {i18n} from '@/i18n'

export const NOTIFICATION_NAMES = {
	'TASK_COMMENT': 'task.comment',
	'TASK_ASSIGNED': 'task.assigned',
	'TASK_DELETED': 'task.deleted',
	'TASK_CREATED': 'task.created',
	'TASK_REMINDER': 'task.reminder',
	'PROJECT_CREATED': 'project.created',
	'TEAM_MEMBER_ADDED': 'team.member.added',
	'TASK_MENTIONED': 'task.mentioned',
} as const

function record(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
}

export function notificationDoer(n: DatabaseNotification): User | undefined {
	const doer = record(record(n.notification).doer)
	return typeof doer.id === 'number' ? doer as User : undefined
}

// The subject line of a letter in Mail. The doer is shown as the sender, so the line leaves them out
// and names the quest, zone or guild the way the game names them.
export function notificationText(n: DatabaseNotification, user: Pick<User, 'id'> | null = null): string {
	const t = i18n.global.t
	const payload = record(n.notification)
	const task = record(payload.task) as Task
	const quest = task.title || getTaskIdentifier(task)
	const project = record(payload.project) as Project
	const assignee = record(payload.assignee) as User
	const member = record(payload.member) as User
	const team = record(payload.team) as Team
	switch (n.name) {
		case NOTIFICATION_NAMES.TASK_COMMENT:
			return t('notification.text.comment', {quest})
		case NOTIFICATION_NAMES.TASK_ASSIGNED:
			return user !== null && user.id === assignee.id
				? t('notification.text.assignedYou', {quest})
				: t('notification.text.assigned', {quest, name: getDisplayName(assignee)})
		case NOTIFICATION_NAMES.TASK_DELETED:
			return t('notification.text.deleted', {quest})
		case NOTIFICATION_NAMES.TASK_CREATED:
			return t('notification.text.created', {quest})
		case NOTIFICATION_NAMES.PROJECT_CREATED:
			return t('notification.text.projectCreated', {zone: project.title})
		case NOTIFICATION_NAMES.TEAM_MEMBER_ADDED:
			return user !== null && user.id === member.id
				? t('notification.text.memberAddedYou', {guild: team.name})
				: t('notification.text.memberAdded', {guild: team.name, name: getDisplayName(member)})
		case NOTIFICATION_NAMES.TASK_REMINDER:
			return t('notification.text.reminder', {quest, zone: project.title})
		case NOTIFICATION_NAMES.TASK_MENTIONED:
			return t('notification.text.mentioned', {quest})
	}

	return ''
}

export function notificationRoute(n: DatabaseNotification): RouteLocationRaw | null {
	const payload = record(n.notification)
	const taskNames = [
		NOTIFICATION_NAMES.TASK_COMMENT,
		NOTIFICATION_NAMES.TASK_ASSIGNED,
		NOTIFICATION_NAMES.TASK_REMINDER,
		NOTIFICATION_NAMES.TASK_MENTIONED,
		NOTIFICATION_NAMES.TASK_CREATED,
	] as string[]
	if (taskNames.includes(n.name ?? '')) {
		const id = record(payload.task).id
		return typeof id === 'number' && id > 0 ? {name: 'task.detail', params: {id}} : null
	}
	if (n.name === NOTIFICATION_NAMES.PROJECT_CREATED) {
		const projectId = record(payload.project).id
		return typeof projectId === 'number' && projectId > 0 ? {name: 'task.index', params: {projectId}} : null
	}
	if (n.name === NOTIFICATION_NAMES.TEAM_MEMBER_ADDED) {
		const id = record(payload.team).id
		return typeof id === 'number' && id > 0 ? {name: 'teams.edit', params: {id}} : null
	}
	return null
}
