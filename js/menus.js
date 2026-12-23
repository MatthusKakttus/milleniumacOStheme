/*
 * Steam opens its menus and notifications as separate windows, created from the hidden window
 * that opened this one.
 */
const steam = window.opener;

const POPUP_MENU = 65536; /* Steam's window creation flags */
const NOT_FOCUSABLE = 512;
const ALWAYS_ON_TOP = 8192;

/** Whether one of Steam's menu windows has keyboard focus. */
export function menuHasFocus() {
	const popups = steam?.g_PopupManager?.GetPopups?.() ?? [];
	return [...popups].some((p) => p.m_strName?.startsWith('contextmenu') && p.m_popup?.document?.hasFocus());
}

/**
 * Menus that open when a tab is hovered take focus from the main window. macOS then resets the
 * pointing hand to an arrow, because only the focused window controls the cursor. Open those menus
 * unfocused. Menus opened by a click keep focus: Steam closes them when they lose it.
 *
 * Notifications: macOS never rounds a window that is always on top. While Steam is the active app,
 * attach them to its main window instead, which keeps them above it, and rounded. In any other app
 * they stay on top, and square.
 */
export function adjustPopups(tabs) {
	if (!steam) return;
	steam.__tahoeTabs = tabs;
	if (steam.__tahoeOpen) return;
	steam.__tahoeOpen = steam.open;

	/* Built in Steam's own window, so that it outlives this one. */
	steam.open = new steam.Function('url', 'name', '...rest', `
		const flags = Number(/[?&]createflags=(\\d+)/.exec(url)?.[1]);
		const tabs = window.__tahoeTabs;
		if (flags & ${POPUP_MENU} && tabs?.isConnected && tabs.matches(':hover'))
			url = url.replace(/createflags=\\d+/, 'createflags=' + (flags | ${NOT_FOCUSABLE}));
		const main = tabs?.isConnected && tabs.ownerDocument.defaultView;
		if (/^notificationtoasts_.*_desktop$/.test(name) && main && main.document.hasFocus()) {
			const id = main.SteamClient?.['Browser']?.GetBrowserID?.(); /* Millennium rewrites a dotted name that is also a Steam class */
			if (id) url = url.replace(/createflags=\\d+/, 'createflags=' + (flags & ~${ALWAYS_ON_TOP} | ${POPUP_MENU})) + '&openerid=' + id;
		}
		return window.__tahoeOpen.call(window, url, name, ...rest);
	`);
}
