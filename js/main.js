import { startRecolor } from './recolor.js';
import { attachLens } from './lens.js';
import { keepFocusOnHover, menuHasFocus } from './menus.js';

const root = document.documentElement;

if (!root.hasAttribute('data-tahoe')) {
	startRecolor(document);

	/*
	 * Window focus: macOS dims traffic lights and labels in inactive windows.
	 * An open menu is a window of its own, but it does not make its owner look inactive.
	 */
	let recheck;
	const syncActive = () => {
		clearTimeout(recheck);
		const inMenu = !document.hasFocus() && menuHasFocus();
		root.toggleAttribute('data-tahoe-inactive', !document.hasFocus() && !inMenu);
		if (inMenu) recheck = setTimeout(syncActive, 250);
	};
	window.addEventListener('focus', syncActive);
	window.addEventListener('blur', () => setTimeout(syncActive, 60));
	syncActive();

	/*
	 * Steam's class names are hashed, and Millennium only resolves readable names in CSS.
	 * So the stylesheets mark elements with a one-shot animation, and this listener receives
	 * each element when it mounts. See the "markers" section of css/shell.css.
	 */
	/* Hidden and removed elements measure 0. */
	const furthest = (elements, edge) => Math.max(0, ...[...elements].map((el) => el.getBoundingClientRect()[edge]));

	/* Calls back when an element is mounted, resized, hidden or removed. */
	const track = (elements, sync) => {
		const observer = new ResizeObserver(sync);
		return (el) => {
			for (const old of elements) if (!old.isConnected) elements.delete(old);
			elements.add(el);
			observer.observe(el);
		};
	};
	const pages = new Set();
	const sidebars = new Set();

	const onMount = {
		'tahoe-local': track(pages, () => {
			root.setAttribute('data-tahoe-view', furthest(pages, 'height') > 0 ? 'native' : 'web');
		}),
		'tahoe-sidebar': track(sidebars, () => {
			root.style.setProperty('--sidebar-w', `${Math.round(furthest(sidebars, 'right'))}px`);
		}),
		'tahoe-lens': attachLens,
		'tahoe-tabs': keepFocusOnHover,
	};
	const seen = new WeakSet();
	document.addEventListener('animationstart', (event) => {
		const handler = onMount[event.animationName];
		if (!handler || seen.has(event.target)) return;
		seen.add(event.target);
		handler(event.target);
	});

	/* Enables the marker animations, now that the listener is ready to receive them. */
	root.setAttribute('data-tahoe', '');
}
