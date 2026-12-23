/*
 * Steam opens its menus as separate windows, created from the hidden window that opened this one.
 */
const steam = window.opener;

const POPUP_MENU = 65536; /* Steam's window creation flags */
const NOT_FOCUSABLE = 512;

/** Whether one of Steam's menu windows has keyboard focus. */
export function menuHasFocus() {
	const popups = steam?.g_PopupManager?.GetPopups?.() ?? [];
	return [...popups].some((p) => p.m_strName?.startsWith('contextmenu') && p.m_popup?.document?.hasFocus());
}

/**
 * Menus that open when a tab is hovered take focus from the main window. macOS then resets the
 * pointing hand to an arrow, because only the focused window controls the cursor. Open those menus
 * unfocused. Menus opened by a click keep focus: Steam closes them when they lose it.
 */
export function keepFocusOnHover(tabs) {
	if (!steam) return;
	steam.__tahoeTabs = tabs;
	if (steam.__tahoeOpen) return;
	steam.__tahoeOpen = steam.open;

	/* Built in Steam's own window, so that it outlives this one. */
	steam.open = new steam.Function('url', '...rest', `
		const flags = Number(/[?&]createflags=(\\d+)/.exec(url)?.[1]);
		const tabs = window.__tahoeTabs;
		if (flags & ${POPUP_MENU} && tabs?.isConnected && tabs.matches(':hover'))
			url = url.replace(/createflags=\\d+/, 'createflags=' + (flags | ${NOT_FOCUSABLE}));
		return window.__tahoeOpen.call(window, url, ...rest);
	`);
}
