/*
 * Steam hard-codes its dark navy palette in roughly 7,000 rules. This rewrites those colours in
 * place, in Steam's own stylesheets, as light-dark(light, dark) pairs. Benefits over a static override
 * sheet: no specificity fights, nothing to regenerate when Steam updates, and any subtree
 * can opt back into the dark palette (text on artwork) with `color-scheme: dark`.
 */
const COLOR = /#[0-9a-f]{3,8}\b|rgba?\([^()]*\)/gi;
const OWN_STYLES = new Set(['SystemAccentColorInject', 'RootColors', 'GlobalColors', 'MillenniumQuickCss']);
const cache = new Map();

function parse(text) {
	if (text[0] === '#') {
		let h = text.slice(1);
		if (h.length < 6) h = [...h].map((c) => c + c).join('');
		if (h.length !== 6 && h.length !== 8) return null;
		const n = (i) => parseInt(h.slice(i, i + 2), 16);
		return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
	}
	const p = text.slice(text.indexOf('(') + 1, -1).split(/[\s,/]+/).filter(Boolean);
	const v = p.map((x) => (x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x)));
	if (v.length < 3 || v.some(Number.isNaN)) return null;
	return [v[0], v[1], v[2], v[3] ?? 1];
}

const round = (n) => Math.round(n * 1000) / 1000;
const grey = (level, a) => `rgba(${level}, ${level}, ${level}, ${round(a)})`;
const ink = (a) => `rgba(0, 0, 0, ${round(a)})`;
const pair = (light, dark) => `light-dark(${light}, ${dark})`;

function describe([r, g, b]) {
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const chroma = max - min;
	let hue = 0;
	if (chroma) {
		if (max === r) hue = ((g - b) / chroma + 6) % 6;
		else if (max === g) hue = (b - r) / chroma + 2;
		else hue = (r - g) / chroma + 4;
		hue *= 60;
	}
	return { chroma, hue, level: Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b) };
}

const isBlue = ({ hue }) => hue >= 192 && hue <= 235;

function accent(a) {
	return a >= 1 ? 'var(--mac-accent)' : `color-mix(in srgb, var(--mac-accent) ${round(a * 100)}%, transparent)`;
}

function background(rgba) {
	const [r, g, b, a] = rgba;
	const c = describe(rgba);
	const original = `rgba(${r}, ${g}, ${b}, ${round(a)})`;
	if (isBlue(c) && c.chroma >= 110) return accent(a);
	if (isBlue(c) && c.chroma > 48) return pair(accent(a * 0.14), original);
	if (c.chroma > 48) return null;

	if (c.level > 170) {
		/* Translucent white lifts a dark surface. On a light one the same job needs black. */
		return a < 0.6 ? pair(ink(a * 0.55), grey(255, a)) : null;
	}
	if (c.level < 14) {
		/* Pure black sits behind video and artwork, and strong scrims cover artwork. Keep both. */
		if (a >= 0.95 && r + g + b > 0) return pair('#e3e3e8', original);
		return a >= 0.5 ? null : pair(ink(a * 0.3), ink(a));
	}
	const dark = grey(Math.round(c.level * 0.95 + 2), a);
	if (a < 0.95) return pair(`rgba(120, 120, 128, ${round(Math.min(a, 0.9) * (c.level > 90 ? 0.7 : 0.3))})`, dark);
	if (c.level < 32) return pair('#f5f5f7', dark);
	if (c.level < 52) return pair('#ffffff', dark);
	if (c.level < 95) return pair('#e8e8ed', dark);
	return pair('#d1d1d6', dark);
}

function foreground(rgba) {
	const [r, g, b, a] = rgba;
	const c = describe(rgba);
	if (isBlue(c) && c.chroma >= 90) return accent(a);
	if (c.chroma > 60) {
		if (c.level < 120) return null;
		const d = (n) => Math.round(n * 0.62);
		return pair(`rgba(${d(r)}, ${d(g)}, ${d(b)}, ${round(a)})`, `rgba(${r}, ${g}, ${b}, ${round(a)})`);
	}
	if (c.level < 60) return null;
	const strength = c.level > 205 ? 0.85 : c.level > 165 ? 0.68 : c.level > 120 ? 0.54 : 0.42;
	/* Steam fades some labels with alpha as well; keep those readable on white. */
	return pair(ink(a >= 0.15 ? Math.max(strength * a, 0.45) : strength * a), grey(c.level, a));
}

function line(rgba) {
	const a = rgba[3];
	const c = describe(rgba);
	if (isBlue(c) && c.chroma >= 110) return accent(a);
	if (c.chroma > 60) return null;
	if (c.level < 14) return pair(ink(a * 0.3), ink(a));
	return pair(ink(Math.min(a, 0.5) * 0.24), grey(c.level, a));
}

function shadow(rgba) {
	return describe(rgba).level < 60 ? pair(ink(rgba[3] * 0.3), ink(rgba[3])) : line(rgba);
}

function textShadow(rgba) {
	return describe(rgba).level < 60 ? pair('transparent', ink(rgba[3])) : null;
}

/* Custom properties have no role of their own. In Steam's palette, light means text. */
function variable(rgba) {
	return describe(rgba).level > 100 ? foreground(rgba) : background(rgba);
}

function roleOf(property) {
	if (property.startsWith('--')) return variable;
	if (property === 'text-shadow') return textShadow;
	if (property.endsWith('shadow')) return shadow;
	if (property.startsWith('background')) return background;
	if (property.startsWith('border') || property.startsWith('outline') || property.startsWith('column-rule')) return line;
	if (property === 'color' || property === 'fill' || property === 'stroke' || property === 'caret-color' || property === '-webkit-text-fill-color') return foreground;
	return null;
}

function convert(role, value) {
	const key = `${role.name}|${value}`;
	let out = cache.get(key);
	if (out === undefined) {
		out = value.replace(COLOR, (match) => {
			const rgba = parse(match);
			if (!rgba || rgba[3] === 0) return match;
			return role(rgba) ?? match;
		});
		cache.set(key, out);
	}
	return out;
}

/* White text on a coloured button must stay white in the light appearance. */
function hasTintedBackground(style) {
	const text = `${style.backgroundColor} ${style.backgroundImage}`;
	return (text.match(COLOR) ?? []).some((match) => {
		const rgba = parse(match);
		return rgba && rgba[3] > 0.5 && describe(rgba).chroma > 90;
	});
}

function recolorRules(rules) {
	for (const rule of rules) {
		const { style } = rule;
		if (style) {
			let tinted;
			for (const property of [...style]) {
				const role = roleOf(property);
				if (!role) continue;
				const value = style.getPropertyValue(property);
				if (value.includes('url(') || !(value.includes('#') || value.includes('rgb'))) continue;
				if (role === foreground && (tinted ??= hasTintedBackground(style))) continue;
				const next = convert(role, value);
				if (next !== value) style.setProperty(property, next, style.getPropertyPriority(property));
			}
		}
		if (rule.cssRules?.length) recolorRules(rule.cssRules);
	}
}

export function startRecolor(doc) {
	const done = new WeakSet();

	const process = (sheet) => {
		if (!sheet || done.has(sheet)) return;
		const owner = sheet.ownerNode;
		if (OWN_STYLES.has(owner?.id) || owner?.id === 'millennium-injected' || owner?.className === 'tahoe-flat') return;
		let rules;
		try {
			rules = sheet.cssRules;
		} catch {
			return; /* cross-origin sheet: not Steam's client UI */
		}
		done.add(sheet);
		recolorRules(rules);
	};

	const watch = (node) => {
		if (node.nodeName !== 'LINK' && node.nodeName !== 'STYLE') return;
		if (node.sheet) process(node.sheet);
		else node.addEventListener('load', () => process(node.sheet), { once: true });
	};

	for (const sheet of doc.styleSheets) process(sheet);
	for (const link of doc.querySelectorAll('link[rel="stylesheet"]')) watch(link);
	new MutationObserver((records) => {
		for (const record of records) record.addedNodes.forEach(watch);
	}).observe(doc.head, { childList: true });

	/* Millennium and its plugins mount <style> elements inside the page, along with their panels. */
	new MutationObserver(() => {
		for (const sheet of doc.styleSheets) process(sheet);
	}).observe(doc.body, { childList: true, subtree: true });

	/* Only now is the light appearance safe to use; see css/tokens.css. */
	doc.documentElement.setAttribute('data-tahoe-recolored', '');
}
