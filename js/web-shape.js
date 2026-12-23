/*
 * What Valve's web stylesheets need beyond the client's recolouring: they name colours, layer
 * translucent black panels over artwork, and give everything gradients, bevels and capitals.
 * Rewriting the rules reaches the newer pages too, whose class names are generated.
 */
import { COLOR, accent, background, describe, foreground, grey, ink, isBlue, pair, parse, round } from './recolor.js';

const NAMED = { white: 'rgb(255, 255, 255)', black: 'rgb(0, 0, 0)' };
const KEYWORDS = /^(inherit|initial|unset|revert|none|auto|transparent|currentcolor)$/i;
const ruler = document.createElement('canvas').getContext('2d');

/* Any other colour name, when it is the whole value. */
function named(value) {
	if (!/^[a-z]+$/i.test(value) || KEYWORDS.test(value) || !CSS.supports('color', value)) return value;
	ruler.fillStyle = value;
	return ruler.fillStyle;
}


function webBackground(rgba) {
	const [r, g, b, a] = rgba;
	const c = describe(rgba);
	/* Panels are often translucent black. White keeps them legible over the page and over artwork. */
	if (c.level < 14 && a >= 0.3) return pair(`rgba(255, 255, 255, ${round(Math.min(1, a * 1.1))})`, a < 0.95 ? ink(a * 0.5) : '#1a1a1c');
	/* Valve's lighter navy fills whole bands of a page; the accent colour is for controls. */
	if (isBlue(c) && c.chroma > 48 && (c.chroma < 110 || a < 0.35)) return pair(`rgba(120, 120, 128, ${round(a * 0.12)})`, `rgba(120, 120, 128, ${round(a * 0.24)})`);
	/* Discounts and "in library" notices: a green tint, with the green text from webForeground. */
	if (isGreen(c) && c.chroma > 48) return pair(`rgba(52, 199, 89, ${round(a * 0.18)})`, `rgba(48, 209, 88, ${round(a * 0.22)})`);
	/* The same light tint, only stronger, marks the item under the pointer. */
	if (c.chroma <= 48 && a >= 0.6 && a < 0.95 && c.level > 170) return pair(ink(0.12), grey(255, 0.2));
	if (c.chroma <= 48 && a < 0.6 && c.level > 170) return pair(ink(Math.min(0.07, a * 0.3)), grey(255, Math.min(0.12, a * 0.5)));
	if (c.chroma <= 48 && a < 0.95 && c.level >= 14) return pair(`rgba(120, 120, 128, ${round(a * 0.16)})`, grey(c.level, a * 0.7));
	return background(rgba);
}

function webForeground(rgba) {
	const c = describe(rgba);
	const a = rgba[3] ?? 1;
	if (isGreen(c) && c.chroma > 60) return pair('#1f8a3b', '#30d158');
	if (isBlue(c) && c.chroma >= 90) return a >= 1 ? 'var(--web-link)' : `color-mix(in srgb, var(--web-link) ${round(Math.max(a, 0.6) * 100)}%, transparent)`;
	return foreground(rgba);
}

/* A variable's name usually says what it paints. Otherwise light means text, as in Valve's palette. */
function webVariable(property) {
	if (/background|bg|panel|gradient|surface|fill/i.test(property)) return webBackground;
	if (/text|title|label|link/i.test(property)) return webForeground;
	return webUnknown;
}

function webUnknown(rgba) {
	return describe(rgba).level > 100 ? webForeground(rgba) : webBackground(rgba);
}

/*
 * The newer pages take every colour from 12-step scales. In Valve's use, 1 to 7 are surfaces and
 * borders, 8 and 10 are a button and its hover state, and 11 and 12 are text.
 */
const NEUTRAL = [
	['#f5f5f7', '#1e1e20'], ['#ffffff', '#28282a'], ['#f2f2f5', '#2e2e31'], ['#ebebef', '#343438'], ['#e5e5ea', '#3a3a3e'], ['#dcdce1', '#424246'],
	['#d1d1d6', '#4c4c50'], ['#e3e3e8', '#4a4a4e'], ['#8e8e93', '#8e8e93'], ['#d6d6db', '#58585d'], ['#636368', '#b4b4ba'], ['#1d1d1f', '#ececef'],
].map((step) => pair(...step));

function scaleStep(property, value) {
	const [, hue, step] = property.match(/^--color-([a-z]+)-(\d+|contrast)$/) ?? [];
	if (!hue || hue === 'accent' || value.includes('var(')) return null;
	if (/^(dull|greyneutral|slate|mauve|sage|olive|sand)$/.test(hue)) return step === 'contrast' ? pair('#1d1d1f', '#ffffff') : NEUTRAL[step - 1];
	if (step === 'contrast') return null;
	if (hue === 'blue') {
		if (step < 8) return pair(accent(step * 0.03), accent(step * 0.05));
		return step === '12' ? pair('#1d1d1f', '#ececef') : 'var(--mac-accent)';
	}
	return null;
}

const CROSS = `url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="black" stroke-width="1.4" stroke-linecap="round"/></svg>')`;

const isGreen = ({ hue }) => hue >= 65 && hue <= 150;
const colours = (text) => (text.match(COLOR) ?? []).map(parse).filter(Boolean);

/* Splits a list at its top-level commas. */
function layers(value) {
	const parts = [''];
	let depth = 0;
	for (const char of value) {
		if (char === '(') depth++;
		if (char === ')') depth--;
		if (char === ',' && !depth) parts.push('');
		else parts[parts.length - 1] += char;
	}
	return parts.map((part) => part.trim());
}

/* Glows and grids behind the content are drawn with radial and conic gradients. */
function withoutGlows(value) {
	if (!/(radial|conic)-gradient\(/.test(value)) return value;
	return layers(value).filter((layer) => layer.includes('url(') || !/(radial|conic)-gradient\(/.test(layer)).join(', ') || 'none';
}

/* The selected item of a list fades from a variable into blue. */
function withoutFade(value) {
	const fill = pair(ink(0.09), grey(255, 0.14));
	return /^linear-gradient\(90deg, var\(--gpBackground-/.test(value) ? `linear-gradient(${fill}, ${fill})` : value;
}

/* A gradient between solid colours is a bevel: use its strongest colour. One that fades out is a scrim or a mask. */
function flatten(value) {
	if (!/^(repeating-)?linear-gradient\(/.test(value) || layers(value).length > 1) return null;
	const stops = colours(value);
	if (stops.length < 2 || value.includes('transparent') || stops.some((stop) => stop[3] < 0.15)) return null;
	const [r, g, b, a] = stops.reduce((best, stop) => (describe(stop).chroma > describe(best).chroma ? stop : best));
	const colour = webBackground([r, g, b, a]) ?? `rgba(${r}, ${g}, ${b}, ${round(a)})`;
	return `linear-gradient(${colour}, ${colour})`;
}

export const web = {
	roleOf(property, roleOf) {
		if (property.startsWith('background')) return webBackground;
		if (property.startsWith('--')) return webVariable(property);
		if (roleOf(property) === foreground) return webForeground;
	},

	normalise(property, value) {
		if (scaleStep(property, value)) return '';
		/* A variable called white should stay white; one for a text colour should not. */
		if (property.startsWith('--')) return /color/i.test(property) && !/white|black/i.test(property) ? named(value.trim()) : value;
		if (value.includes('url(')) return value;
		if (property === 'background-image' && flatten(value)) return '';
		return named(value.replace(/\b(white|black)\b/g, (name) => NAMED[name]));
	},

	reshape(style, change) {
		const get = (property) => style.getPropertyValue(property);
		const set = (property, value) => change(property, value, style.getPropertyPriority(property));

		for (const property of [...style]) {
			if (!property.startsWith('--color-')) continue;
			const step = scaleStep(property, get(property));
			if (step) set(property, step);
		}

		/* Relative colours cannot start from light-dark(), which the scales now use. */
		for (const property of [...style]) {
			const value = get(property);
			if (!value.includes('rgb(from ')) continue;
			const mixed = value.replace(/rgb\(from (var\(--[\w-]+\)) r g b ?\/ ?([\d.]+)(%?)\)/g, (_, colour, alpha, percent) =>
				`color-mix(in srgb, ${colour} ${percent ? alpha : alpha * 100}%, transparent)`);
			if (mixed !== value) set(property, mixed);
		}

		/* Gradient lettering. */
		if (get('background-clip') === 'text' || get('-webkit-background-clip') === 'text') {
			set('background-image', 'none');
			set('color', 'var(--label)');
			set('-webkit-text-fill-color', 'var(--label)');
		}

		/* A shorthand that uses variables has no longhands to read yet. */
		for (const property of ['background', 'background-image', ...[...style].filter((name) => name.startsWith('--'))]) {
			const value = get(property);
			const plain = withoutFade(withoutGlows(value));
			if (plain !== value) set(property, plain);
		}

		const flat = flatten(get('background-image').replace(/\b(white|black)\b/g, (name) => NAMED[name]));
		if (flat) set('background-image', flat);

		for (const corner of ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius',
			'border-start-start-radius', 'border-start-end-radius', 'border-end-start-radius', 'border-end-end-radius']) {
			const size = get(corner);
			if (/^[1-5](\.\d+)?px$/.test(size)) set(corner, 'var(--web-radius)');
		}
		/* Valve's font has this cross, macOS does not. */
		if (get('content').includes('🞭')) {
			set('content', '""');
			set('background', 'var(--label-2)');
			set('border-radius', '0');
			set('mask', CROSS);
		}
		if (get('text-transform') === 'uppercase') set('text-transform', 'none');
		if (/^(0?\.[2-9]|[1-9])/.test(get('letter-spacing'))) set('letter-spacing', 'normal');
		if (get('text-shadow') && get('text-shadow') !== 'none') set('text-shadow', 'none');
	},
};
