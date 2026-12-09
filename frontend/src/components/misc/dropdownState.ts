import type {InjectionKey, Ref} from 'vue'

// The submenu open in a dropdown, shared by its DropdownSubmenu entries so only one is open at a time.
export const dropdownSubmenuKey: InjectionKey<Ref<symbol | null>> = Symbol('dropdownSubmenu')

// The dropdown open anywhere in the app, so opening another one closes it.
export const openMenu: {current: {close: () => void, element: HTMLElement | undefined} | null} = {current: null}
