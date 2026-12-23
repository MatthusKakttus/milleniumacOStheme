/*
 * Marks parts of the newer pages, which only have generated class names, for css/webkit.css.
 * Everything is judged by how it renders, so nothing here depends on Valve's names.
 */
const LEGACY = /\bbtn(v6)?_/;

function toolbar(doc) {
	const search = doc.querySelector('form[role="search"]:not([data-tahoe-search])');
	if (!search) return;
	search.dataset.tahoeSearch = '';
	/* The store's toolbar: the widest ancestor that is still a bar. Its parent also holds the shade under an open menu. */
	let bar = search;
	for (let el = search; el && el !== doc.body; el = el.parentElement) {
		const { width, height } = el.getBoundingClientRect();
		if (height > 90) break;
		if (height > 0 && width > bar.getBoundingClientRect().width) bar = el;
	}
	bar.dataset.tahoeToolbar = '';
}

/* What each link in the toolbar's menus and search suggestions is, for css/web/store-menus.css. */
function menuItem(el) {
	const { width, height } = el.getBoundingClientRect();
	if (!width || !height || !el.textContent.trim()) return null; /* hidden or still loading */
	const image = el.querySelector('img');
	const icon = el.querySelector('svg');
	if (height > 60) {
		if (image) return image.parentElement === el && image.alt ? 'product' : 'picture';
		if (el.querySelector('[style*="url("]')) return 'banner';
		return icon ? 'symbol' : null; /* its pictures are still loading */
	}
	if (el.parentElement.childElementCount > 1 && el.parentElement.querySelector(':scope > button')) return 'tab';
	const { backgroundColor, backgroundImage, display } = getComputedStyle(el);
	if (display === 'inline') return 'link';
	if (image || backgroundImage !== 'none') return 'game';
	if (icon) return 'action';
	return backgroundColor.endsWith(', 0)') ? 'row' : 'tag';
}

function menus(bar) {
	for (const el of bar.querySelectorAll('a:not([data-tahoe-menu]), button:not([data-tahoe-menu])')) {
		if (el.closest('form') || (el.closest('[role="navigation"]') && !el.closest('[id^="searchSuggestions"]'))) continue;
		const kind = menuItem(el);
		if (!kind) continue;
		el.dataset.tahoeMenu = kind;
		if (kind === 'row') el.parentElement.dataset.tahoeMenu = 'list';
		if (kind === 'symbol') for (const box of [el.parentElement, el.parentElement.parentElement]) box.dataset.tahoeTiles = '';
	}
}

const solid = (el) => !/, 0\)$/.test(getComputedStyle(el).backgroundColor);

/* The box around a price and its "Add to Cart" button, and what can sit next to it. */
function priceBox(box) {
	const kind = !box.querySelector('button') ? 'link' : box.childElementCount > 1 ? '' : 'free';
	if (box.dataset.tahoePrice === kind) return;
	box.dataset.tahoePrice = kind;
	let history = false;
	for (const el of box.parentElement.children) {
		if (el === box || !el.childElementCount) continue;
		const badge = el.firstElementChild.nodeName === 'svg'; /* Pre-Purchase */
		el.dataset.tahoePrice = badge ? 'badge' : 'history';
		if (!badge) history = true;
	}
	if (!history && box.previousElementSibling?.dataset.tahoePrice === 'badge') box.parentElement.dataset.tahoePrice = 'row';
}

/* The compact wishlist leaves some prices without a button, and switching views adds or removes it. */
function prices(doc) {
	for (const price of doc.querySelectorAll('a > [role="link"]')) {
		const box = price.parentElement.parentElement;
		if (box.dataset.tahoePrice !== undefined || (box.offsetHeight > 0 && box.offsetHeight < 48 && solid(box))) priceBox(box);
	}
}

const seen = new WeakSet();

function buttons(doc) {
	for (const el of doc.querySelectorAll('button, a[class], [role="button"], input[type="submit"]')) {
		if (seen.has(el) || el.dataset.tahoeMenu || LEGACY.test(el.className) || el.closest('form[role="search"]')) continue;
		const { width, height } = el.getBoundingClientRect();
		if (!width) continue; /* hidden for now */
		seen.add(el);
		if (height < 18 || height > 48 || width > 420 || !el.textContent.trim() || el.querySelector('img')) continue;
		/* Some buttons paint a label that fills them instead. */
		const label = el.firstElementChild;
		const painted = label && label.offsetWidth > width * 0.85 && !/, 0\)$/.test(getComputedStyle(label).backgroundColor + getComputedStyle(label).backgroundImage.replace('none', ', 0)')) ? label : el;
		const { backgroundColor, backgroundImage, borderTopWidth } = getComputedStyle(painted);
		const [red, green, blue, alpha = 1] = (backgroundImage.match(/rgba?\([^()]*\)/)?.[0] ?? backgroundColor).match(/[\d.]+/g).map(Number);
		if (alpha > 0.6 && Math.max(green, blue) - Math.min(red, green, blue) > 80 && red < 160) {
			el.dataset.tahoeButton = 'prominent';
			const box = [el.parentElement, el.parentElement.parentElement].find((parent) => parent.offsetHeight <= height + 12 && solid(parent));
			if (box && el.tagName === 'BUTTON') priceBox(box);
		}
		else if (alpha > 0 || borderTopWidth !== '0px') el.dataset.tahoeButton = '';
	}
}

/* Customer reviews on a game's page: a rule separates each text from its votes. */
function reviews(doc) {
	const root = doc.querySelector('#app_reviews_hash');
	if (!root) return;
	for (const rule of root.querySelectorAll('hr')) {
		const content = rule.parentElement.parentElement;
		const card = content.parentElement;
		if (card.dataset.tahoeReview !== undefined) continue;
		const wide = card.firstElementChild !== content;
		card.dataset.tahoeReview = wide ? 'wide' : 'narrow';
		content.firstElementChild.dataset.tahoeReview = 'head';
		if (wide) card.firstElementChild.firstElementChild.dataset.tahoeReview = 'avatar';
	}
	const title = root.querySelector('h2')?.parentElement;
	if (title) title.dataset.tahoeReview = 'title';
	const filters = root.querySelector('button.DialogButton')?.parentElement.parentElement;
	if (filters?.offsetHeight < 60) filters.dataset.tahoeReview = 'filters';
	const graph = filters?.previousElementSibling;
	if (graph?.querySelector('polygon')) graph.dataset.tahoeReview = 'graph';
	/* The verdict, and the totals beside it */
	const verdict = title?.nextElementSibling?.children;
	if (verdict?.length === 4) for (const el of [verdict[1], ...verdict[2].children]) el.dataset.tahoeReview = 'total';
}

/* Developers draw for Steam's dark page. White logos on a clear ground need one of their own in the light appearance. */
const drawn = new WeakSet();

function clearArt(doc) {
	for (const img of doc.querySelectorAll('.game_area_description img, #awardsTable img')) {
		if (drawn.has(img) || !img.complete || !img.naturalWidth) continue;
		drawn.add(img);
		if (/\.jpe?g(\?|$)/i.test(img.currentSrc)) continue;
		const copy = new Image();
		copy.crossOrigin = 'anonymous';
		copy.onload = () => {
			const canvas = new OffscreenCanvas(24, 24).getContext('2d');
			canvas.drawImage(copy, 0, 0, 24, 24);
			const { data } = canvas.getImageData(0, 0, 24, 24);
			let cover = 0;
			let light = 0;
			for (let i = 0; i < data.length; i += 4) {
				cover += data[i + 3];
				light += (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) * data[i + 3];
			}
			if (cover < 24 * 24 * 255 * 0.7 && light / cover > 170) img.dataset.tahoeArt = 'light';
		};
		copy.src = img.currentSrc;
	}
}

/* Steam draws some logos blurred behind a row of games. */
function glows(doc) {
	for (const canvas of doc.querySelectorAll('.game_description_column canvas')) {
		for (const el of canvas.parentElement.parentElement.children) {
			if (getComputedStyle(el).position === 'absolute' && !el.textContent.trim()) el.dataset.tahoeGlow = '';
		}
	}
}

/* Rows of covers where no game has a price yet. */
function priceless(doc) {
	let changed = false;
	for (const row of doc.querySelectorAll('.store_horizontal_autoslider')) {
		const had = row.hasAttribute('data-tahoe-priceless');
		const has = row.toggleAttribute('data-tahoe-priceless', !!row.querySelector('.store_capsule > .discount_block.empty') && !row.querySelector('.discount_block:not(.empty)'));
		changed ||= had !== has;
	}
	/* Steam's script then measures the rows again. */
	if (changed) doc.defaultView.dispatchEvent(new Event('resize'));
}

/* Charts: a sidebar, headings in capitals, lists of games and banners of covers. */
function charts(doc) {
	const shell = doc.querySelector('.SteamChartsShell');
	if (!shell) return;
	/* The links name a country, which the page's address may not share. */
	const place = (path) => path.replace(/\/(topselling|topsellers)\/[^/]+/, '/$1').replace(/\/+$/, '');
	const sidebar = shell.previousElementSibling?.querySelector('.Panel');
	if (sidebar) {
		sidebar.dataset.tahoeCharts = 'sidebar';
		for (const link of sidebar.querySelectorAll('a')) {
			if (place(link.pathname) === place(doc.location.pathname)) link.dataset.tahoeCharts = 'current';
			else delete link.dataset.tahoeCharts;
		}
	}
	for (const card of shell.querySelectorAll('[data-tahoe-card=""]')) {
		if (card.matches('.Panel') && card.previousElementSibling && card.querySelector('a + a')) card.dataset.tahoeCharts = 'top';
	}
	for (const link of shell.querySelectorAll('a')) {
		if (link.dataset.tahoeCharts || link.closest('table, [popover]')) continue;
		const { width, height } = link.getBoundingClientRect();
		const style = getComputedStyle(link);
		if (width > 400 && height > 120 && height < 300 && link.textContent.trim()) (style.position === 'absolute' ? link.parentElement : link).dataset.tahoeCharts = 'banner';
		else if (height > 30 && height < 60 && style.backgroundImage.startsWith('linear-gradient')) link.dataset.tahoeCharts = 'link';
	}
	for (const el of shell.querySelectorAll('h1, .Panel > div:first-child:not(.Panel), .Panel > div > div:first-child:not(.Panel), .Panel b, .Panel a, .Panel span, .Panel a > div > div')) {
		if (el.closest('table, svg, [popover]')) continue;
		const own = [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.data).join('').trim();
		const bold = el.firstElementChild?.tagName === 'B';
		if (el.tagName === 'DIV' && (own || bold) && el.nextElementSibling && !el.closest('a')) el.dataset.tahoeCharts ??= 'heading';
		if (el.matches('a > div > div:first-child')) continue; /* a game's own name */
		if (doc.documentElement.lang === 'en' && /[A-Z]{3}/.test(own) && !/[a-z]/.test(own)) el.dataset.tahoeCaps = '';
	}
}

const checked = new WeakSet();

/* Grey or translucent, which is what every panel becomes after recolouring. */
function isPanel({ backgroundColor, backgroundImage }) {
	if (backgroundImage !== 'none' && !/^linear-gradient\([^;]*\)$/.test(backgroundImage)) return false;
	const source = backgroundImage === 'none' ? backgroundColor : backgroundImage;
	const colours = source.match(/rgba?\([^()]*\)/g) ?? [];
	return colours.length > 0 && colours.every((colour) => {
		const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number);
		return Math.max(r, g, b) - Math.min(r, g, b) < 14 && (a === 1 || a < 0.7);
	}) && colours.some((colour) => !/, 0\)$/.test(colour));
}

/* Only a shadow is left of a panel that was painted with a glow. */
function isRaised({ backgroundColor, backgroundImage, boxShadow }) {
	return backgroundImage === 'none' && backgroundColor.endsWith(', 0)') && /^rgba?\([^()]*\) (-?[\d.]+px ){2}[1-9]/.test(boxShadow) && !boxShadow.includes('inset');
}

/* Text over artwork keeps the dark palette. Layers of artwork sit behind their siblings. */
function artwork(el) {
	const { position, opacity } = getComputedStyle(el);
	const owner = position === 'absolute' && !el.textContent.trim() ? el.parentElement : el;
	if (owner !== el && opacity < 0.5) return; /* a faint tint, such as a creator's blurred avatar */
	const { width, height } = owner.getBoundingClientRect();
	if (width < 1400 && height < 600 && owner.textContent.trim()) owner.dataset.tahoeArtwork = '';
}

/* The outermost panel becomes a card, the ones inside it and full-width bands lose their background. */
function cards(doc) {
	/* Generated class names end in a dash. */
	for (const el of doc.body.querySelectorAll('[class$="-"], [class*="- "]')) {
		if (checked.has(el) || el.dataset.tahoeButton !== undefined) continue;
		const { width, height } = el.getBoundingClientRect();
		if (!width || !height) continue;
		checked.add(el);
		if (width < 160 || height < 44) continue;
		/* A sale's own dark page keeps the dark palette. */
		const [red, green, blue, alpha = 1] = getComputedStyle(el).backgroundColor.match(/[\d.]+/g).map(Number);
		const tinted = Math.max(red, green, blue) - Math.min(red, green, blue) > 12; /* in dark mode every page is dark grey */
		if (width >= doc.documentElement.clientWidth * 0.95 && height > 600 && alpha > 0.9 && Math.max(red, green, blue) < 110 && (tinted || doc.documentElement.dataset.tahoeScheme === 'light')) {
			el.dataset.tahoeArtwork = 'page';
			continue;
		}
		if (/^url\(/.test(getComputedStyle(el).backgroundImage)) {
			const clip = doc.documentElement.clientWidth;
			if (width >= clip * 0.95 && height > 600) el.dataset.tahoeCard = 'none'; /* the page's own artwork */
			else artwork(el);
			continue;
		}
		if (el.closest('[data-tahoe-toolbar], button, [role="dialog"], [role="menu"]')) continue;
		const style = getComputedStyle(el);
		if (style.position === 'fixed' || style.position === 'absolute' || !(isPanel(style) || isRaised(style))) continue;
		if (width > 1400 || width >= doc.documentElement.clientWidth * 0.95) el.dataset.tahoeCard = 'none';
		else {
			/* A pop-up belongs to the card it was opened from, but floats above it. */
			const outer = el.parentElement.closest('[data-tahoe-card=""], [popover]');
			el.dataset.tahoeCard = outer?.dataset.tahoeCard === '' ? 'none' : '';
		}
	}
}

export function markParts(doc) {
	const mark = () => {
		toolbar(doc);
		doc.querySelectorAll('[data-tahoe-toolbar]').forEach(menus);
		buttons(doc);
		prices(doc);
		reviews(doc);
		glows(doc);
		clearArt(doc);
		cards(doc);
		charts(doc);
		priceless(doc);
	};
	/* Pages load in bursts; one pass per burst is enough. */
	let timer = 0;
	const queue = () => { timer ||= setTimeout(() => { timer = 0; mark(); }, 120); };
	new MutationObserver((records) => {
		/* Menus are built as they open: mark them before they are first drawn. */
		new Set(records.map(({ target }) => target.closest?.('[data-tahoe-toolbar]'))).forEach((bar) => bar && menus(bar));
		queue();
	}).observe(doc.body, { childList: true, subtree: true });
	queue();
}
