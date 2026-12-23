/*
 * Recolours Store and Community pages with the same rules as the client (see recolor.js).
 *
 * Steam serves most of these stylesheets from another host, where scripts can neither read nor
 * edit them. The same files are also available from the page's own host, so they are fetched there
 * and only the colours that change are added back, right after the original so the cascade holds.
 */
import { recolorRules, overrides } from './recolor.js';
import { web } from './web-shape.js';

const OWN = /^(SystemAccentColorInject|RootColors|GlobalColors|MillenniumQuickCss|MillenniumSliderConditions)$/;
const CACHE_PREFIX = 'tahoe-colours-1:';

function readable(sheet) {
	try {
		return sheet.cssRules;
	} catch {
		return null;
	}
}

async function fetchCss(url) {
	const response = await fetch(url, { cache: 'force-cache' }).catch(() => null);
	return response?.ok && response.headers.get('content-type')?.includes('text/css') ? response.text() : null;
}

async function fetchOverrides(href) {
	const url = new URL(href);
	const key = CACHE_PREFIX + url.pathname + (url.searchParams.get('v') ?? url.searchParams.get('contenthash') ?? '');
	try {
		const saved = sessionStorage.getItem(key);
		if (saved !== null) return saved;
	} catch { /* storage can be unavailable or full: only a cache */ }

	/* Seasonal sale styles only exist on their own host, which does allow reading them. */
	const text = await fetchCss(location.origin + url.pathname + url.search) ?? await fetchCss(href);
	if (text === null) return '';
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(text);
	const css = overrides(sheet.cssRules, web);
	try {
		sessionStorage.setItem(key, css);
	} catch { /* see above */ }
	return css;
}

export async function startWebRecolor(doc) {
	const started = new WeakMap();

	/* The same promise for a sheet already under way, so the page only counts as recoloured once all are. */
	const process = (sheet) => {
		if (!sheet) return undefined;
		if (!started.has(sheet)) started.set(sheet, recolor(sheet));
		return started.get(sheet);
	};

	const recolor = async (sheet) => {
		const owner = sheet.ownerNode;
		if (!owner) return;
		if (OWN.test(owner.id) || owner.dataset.tahoe !== undefined) return;
		if (sheet.href && !/\.(steamstatic|steampowered|steamcommunity|akamaihd)\.(com|net)$/.test('.' + new URL(sheet.href).hostname)) return;
		try {
			const rules = readable(sheet);
			if (rules) return recolorRules(rules, web);
			const css = await fetchOverrides(sheet.href);
			if (!css || !owner.isConnected) return;
			const style = doc.createElement('style');
			style.dataset.tahoe = '';
			style.textContent = css;
			owner.after(style);
		} catch (error) {
			console.warn('Tahoe: could not recolour', sheet.href ?? owner.id, error);
		}
	};

	const processAll = () => Promise.all([...doc.styleSheets].map(process));

	const watch = (node) => {
		if (node.nodeName === 'LINK' && !node.sheet) node.addEventListener('load', () => process(node.sheet), { once: true });
		else if (node.sheet) process(node.sheet);
	};
	new MutationObserver((records) => {
		for (const record of records) record.addedNodes.forEach(watch);
	}).observe(doc.documentElement, { childList: true, subtree: true });
	doc.querySelectorAll('link[rel="stylesheet"]').forEach(watch);

	/* For what light-dark() cannot express, such as filters on white icons. */
	const root = doc.documentElement;
	const light = matchMedia('(prefers-color-scheme: light)');
	const syncScheme = () => {
		const allowed = getComputedStyle(root).colorScheme;
		root.dataset.tahoeScheme = allowed.includes(' ') ? (light.matches ? 'light' : 'dark') : allowed;
	};

	performance.mark('tahoe-start');
	await processAll();
	performance.measure('tahoe', 'tahoe-start');
	const markRoot = () => {
		root.setAttribute('data-tahoe', '');
		root.setAttribute('data-tahoe-recolored', '');
		syncScheme();
	};
	markRoot();
	/* React can rebuild the root element after the page has loaded, which drops these attributes. */
	new MutationObserver(() => {
		if (!root.hasAttribute('data-tahoe-recolored')) markRoot();
	}).observe(root, { attributeFilter: ['data-tahoe-recolored'] });
	light.addEventListener('change', syncScheme);
}
