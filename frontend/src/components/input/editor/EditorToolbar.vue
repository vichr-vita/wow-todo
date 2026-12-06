<template>
	<div
		ref="toolbarRef"
		class="editor-toolbar"
		role="toolbar"
		:aria-label="$t('input.editor.toolbarLabel')"
	>
		<Dropdown class="editor-toolbar__format">
			<template #trigger="{toggleOpen, open}">
				<button
					v-tooltip="$t('input.editor.format')"
					type="button"
					class="editor-toolbar__trigger"
					:aria-label="$t('input.editor.format')"
					aria-haspopup="true"
					:aria-expanded="open"
					@click="(event: MouseEvent) => onTriggerClick(event, toggleOpen, open)"
					@keydown.down.prevent="() => onTriggerClick(undefined, toggleOpen, open)"
				/>
			</template>
			<template #default="{close}">
				<div
					class="editor-toolbar__menu"
					@keydown="onMenuKeydown"
				>
					<p
						class="editor-toolbar__menu-title"
						aria-hidden="true"
					>
						{{ $t('input.editor.format') }}
					</p>
					<DropdownItem
						v-for="(action, index) in actions"
						:key="action.label"
						class="editor-toolbar__menu-item"
						:class="{
							'is-checked': action.isActive?.(),
							'is-group-start': action.startsGroup && index > 0,
						}"
						:aria-pressed="action.isActive === undefined ? undefined : action.isActive()"
						@click="(event: MouseEvent) => { action.run(event); close() }"
					>
						{{ $t(action.label) }}
					</DropdownItem>
				</div>
			</template>
		</Dropdown>

		<div
			v-if="tableMode"
			class="editor-toolbar__table-buttons"
		>
			<XButton
				v-for="command in tableCommands"
				:key="command.label"
				variant="secondary"
				:shadow="false"
				:disabled="!command.can()"
				@click="command.run"
			>
				{{ $t(command.label) }}
			</XButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import {ref, nextTick} from 'vue'
import type {Editor} from '@tiptap/vue-3'

import XButton from '@/components/input/Button.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import {setLinkInEditor} from '@/components/input/editor/setLinkInEditor'

// The editor's formatting commands behind the chat frame's speech bubble menu button,
// listed in a Classic drop-down menu so the text reads as plain parchment prose. TipTap renders it
// under the text while editing; the `/` menu and keyboard shortcuts reach the same commands.
const props = defineProps<{
	editor: Editor,
}>()

const emit = defineEmits(['imageUploadClicked'])

const tableMode = ref(false)

function toggleTableMode() {
	tableMode.value = !tableMode.value
}

interface ToolbarAction {
	label: string
	startsGroup?: boolean
	isActive?: () => boolean
	run: (event: MouseEvent) => void
}

const actions: ToolbarAction[] = [
	...([1, 2, 3] as const).map((level): ToolbarAction => ({
		label: `input.editor.heading${level}`,
		startsGroup: level === 1,
		isActive: () => props.editor.isActive('heading', {level}),
		run: () => props.editor.chain().focus().toggleHeading({level}).run(),
	})),
	{
		label: 'input.editor.text',
		isActive: () => props.editor.isActive('paragraph'),
		run: () => props.editor.chain().focus().setParagraph().run(),
	},
	{
		label: 'input.editor.bold',
		startsGroup: true,
		isActive: () => props.editor.isActive('bold'),
		run: () => props.editor.chain().focus().toggleBold().run(),
	},
	{
		label: 'input.editor.italic',
		isActive: () => props.editor.isActive('italic'),
		run: () => props.editor.chain().focus().toggleItalic().run(),
	},
	{
		label: 'input.editor.underline',
		isActive: () => props.editor.isActive('underline'),
		run: () => props.editor.chain().focus().toggleUnderline().run(),
	},
	{
		label: 'input.editor.strikethrough',
		isActive: () => props.editor.isActive('strike'),
		run: () => props.editor.chain().focus().toggleStrike().run(),
	},
	{
		label: 'input.editor.code',
		startsGroup: true,
		isActive: () => props.editor.isActive('codeBlock'),
		run: () => props.editor.chain().focus().toggleCodeBlock().run(),
	},
	{
		label: 'input.editor.quote',
		isActive: () => props.editor.isActive('blockquote'),
		run: () => props.editor.chain().focus().toggleBlockquote().run(),
	},
	{
		label: 'input.editor.bulletList',
		startsGroup: true,
		isActive: () => props.editor.isActive('bulletList'),
		run: () => props.editor.chain().focus().toggleBulletList().run(),
	},
	{
		label: 'input.editor.orderedList',
		isActive: () => props.editor.isActive('orderedList'),
		run: () => props.editor.chain().focus().toggleOrderedList().run(),
	},
	{
		label: 'input.editor.taskList',
		isActive: () => props.editor.isActive('taskList'),
		run: () => props.editor.chain().focus().toggleTaskList().run(),
	},
	{
		label: 'input.editor.image',
		startsGroup: true,
		run: event => emit('imageUploadClicked', event),
	},
	{
		label: 'input.editor.link',
		isActive: () => props.editor.isActive('link'),
		run: () => setLinkInEditor(triggerRect(), props.editor),
	},
	{
		label: 'input.editor.horizontalRule',
		run: () => props.editor.chain().focus().setHorizontalRule().run(),
	},
	{
		label: 'input.editor.table.title',
		isActive: () => props.editor.isActive('table'),
		run: toggleTableMode,
	},
	{
		label: 'input.editor.undo',
		startsGroup: true,
		run: () => props.editor.chain().focus().undo().run(),
	},
	{
		label: 'input.editor.redo',
		run: () => props.editor.chain().focus().redo().run(),
	},
]

interface TableCommand {
	label: string
	can: () => boolean
	run: () => void
}

function tableCommand(label: string, command: (chain: ReturnType<Editor['chain']>) => ReturnType<Editor['chain']>, can: () => boolean): TableCommand {
	return {
		label: `input.editor.table.${label}`,
		can,
		run: () => command(props.editor.chain().focus()).run(),
	}
}

const tableCommands: TableCommand[] = [
	tableCommand('insert', chain => chain.insertTable({rows: 3, cols: 3, withHeaderRow: true}), () => true),
	tableCommand('addColumnBefore', chain => chain.addColumnBefore(), () => props.editor.can().addColumnBefore()),
	tableCommand('addColumnAfter', chain => chain.addColumnAfter(), () => props.editor.can().addColumnAfter()),
	tableCommand('deleteColumn', chain => chain.deleteColumn(), () => props.editor.can().deleteColumn()),
	tableCommand('addRowBefore', chain => chain.addRowBefore(), () => props.editor.can().addRowBefore()),
	tableCommand('addRowAfter', chain => chain.addRowAfter(), () => props.editor.can().addRowAfter()),
	tableCommand('deleteRow', chain => chain.deleteRow(), () => props.editor.can().deleteRow()),
	tableCommand('deleteTable', chain => chain.deleteTable(), () => props.editor.can().deleteTable()),
	tableCommand('mergeCells', chain => chain.mergeCells(), () => props.editor.can().mergeCells()),
	tableCommand('splitCell', chain => chain.splitCell(), () => props.editor.can().splitCell()),
	tableCommand('toggleHeaderColumn', chain => chain.toggleHeaderColumn(), () => props.editor.can().toggleHeaderColumn()),
	tableCommand('toggleHeaderRow', chain => chain.toggleHeaderRow(), () => props.editor.can().toggleHeaderRow()),
	tableCommand('toggleHeaderCell', chain => chain.toggleHeaderCell(), () => props.editor.can().toggleHeaderCell()),
	tableCommand('mergeOrSplit', chain => chain.mergeOrSplit(), () => props.editor.can().mergeOrSplit()),
	tableCommand('fixTables', chain => chain.fixTables(), () => props.editor.can().fixTables()),
]

const toolbarRef = ref<HTMLElement | null>(null)

// The link prompt opens next to the Format button; the menu entry is gone once it closes.
function triggerRect(): DOMRect {
	return toolbarRef.value?.querySelector('.editor-toolbar__trigger')?.getBoundingClientRect() ?? new DOMRect()
}

function menuItems(): HTMLButtonElement[] {
	return Array.from(toolbarRef.value?.querySelectorAll<HTMLButtonElement>('.dropdown-menu button:not(:disabled)') ?? [])
}

// Opening from the keyboard (Enter, Space or ArrowDown) moves focus into the menu.
async function onTriggerClick(event: MouseEvent | undefined, toggleOpen: () => void, open: boolean) {
	if (event === undefined && open) {
		menuItems()[0]?.focus()
		return
	}
	toggleOpen()
	// detail is 0 for keyboard clicks
	if (!open && (event === undefined || event.detail === 0)) {
		await nextTick()
		menuItems()[0]?.focus()
	}
}

// Arrow keys, Home and End move through the menu entries, wrapping at the ends.
function onMenuKeydown(event: KeyboardEvent) {
	const items = menuItems()
	if (items.length === 0) {
		return
	}
	const current = items.indexOf(document.activeElement as HTMLButtonElement)
	const next = {
		ArrowDown: (current + 1) % items.length,
		ArrowUp: (current - 1 + items.length) % items.length,
		Home: 0,
		End: items.length - 1,
	}[event.key]
	if (next === undefined) {
		return
	}
	event.preventDefault()
	items[next].focus()
}
</script>

<style lang="scss" scoped>
.editor-toolbar {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: .5rem;
	user-select: none;
}

// The chat frame's menu button: a small square speech bubble that opens a drop-down.
.editor-toolbar__trigger {
	inline-size: wow-px(26);
	block-size: wow-px(26);
	padding: 0;
	border: 0;
	background: url('#{$wow-textures}/chatframe/ui-chaticon-chat-up.png') center / 100% 100% no-repeat;
	cursor: pointer;

	&:active,
	&[aria-expanded='true'] {
		background-image: url('#{$wow-textures}/chatframe/ui-chaticon-chat-down.png');
	}

	&:hover,
	&:focus-visible {
		filter: brightness(1.25);
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: 1px;
	}

	@at-root .no-wow-assets & {
		border: 1px solid var(--wow-metal);
		background: var(--wow-surface);
	}
}

// A UIDropDownMenu: gold title row, white entries a button high (16 art pixels), the check
// texture beside active ones. Opaque, so parchment text does not show through the entries.
.editor-toolbar__format :deep(.dropdown-content) {
	background: rgb(10, 10, 22) padding-box;
}

.editor-toolbar__menu {
	font-family: $wow-font;
	font-size: .85rem;
}

.editor-toolbar__menu-title {
	margin: 0;
	padding-inline: 1.6rem 1rem;
	line-height: wow-px(16);
	@include wow-text-gold;
}

.editor-toolbar__menu .editor-toolbar__menu-item {
	padding-block: 0;
	padding-inline: 1.6rem 1rem;
	font-size: inherit;
	line-height: wow-px(16);

	&.is-group-start {
		margin-block-start: wow-px(5);
	}

	&.is-checked::after {
		content: '';
		position: absolute;
		inset-inline-start: .3rem;
		inset-block-start: 50%;
		inline-size: 1.05rem;
		block-size: 1.05rem;
		transform: translateY(-50%);
		background: url('#{$wow-textures}/common/ui-dropdownradiochecks.png') 0 0 / 200% 200% no-repeat;
	}

	&:focus-visible {
		outline: 1px solid var(--wow-gold);
		outline-offset: -1px;
	}
}

.editor-toolbar__table-buttons {
	flex-basis: 100%;
	display: flex;
	flex-wrap: wrap;
	gap: .35rem .5rem;
}
</style>
