/*
 * What Valve's web stylesheets need beyond the client's recolouring: they name colours, layer
 * translucent black panels over artwork, and give everything gradients, bevels and capitals.
 * Rewriting the rules reaches the newer pages too, whose class names are generated.
 */
import { COLOR, accent, background, describe, foreground, grey, ink, isBlue, pair, parse, round } from './recolor.js';

const NAMED = { white: 'rgb(255, 255, 255)', black: 'rgb(0, 0, 0)' };

function webBackground(rgba) {
	const [r, g, b, a] = rgba;
	const c = describe(rgba);
	/* Panels are often translucent black. White keeps them legible over the page and over artwork. */
	if (c.level < 14 && a >= 0.3) return pair(`rgba(255, 255, 255, ${round(Math.min(1, a * 1.1))})`, a < 0.95 ? ink(a * 0.5) : '#1a1a1c');
	if (isBlue(c) && c.chroma > 48 && c.chroma < 110) return pair(accent(a * 0.12), accent(a * 0.2));
	/* Discounts and "in library" notices: a green tint, with the green text from webForeground. */
	if (isGreen(c) && c.chroma > 48) return pair(`rgba(52, 199, 89, ${round(a * 0.18)})`, `rgba(48, 209, 88, ${round(a * 0.22)})`);
	if (c.chroma <= 48 && a < 0.6 && c.level > 170) return pair(ink(Math.min(0.07, a * 0.3)), grey(255, Math.min(0.12, a * 0.5)));
	if (c.chroma <= 48 && a < 0.95 && c.level >= 14) return pair(`rgba(120, 120, 128, ${round(a * 0.16)})`, grey(c.level, a * 0.7));
	return background(rgba);
}

function webForeground(rgba) {
	const c = describe(rgba);
	if (isGreen(c) && c.chroma > 60) return pair('#1f8a3b', '#30d158');
	return foreground(rgba);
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

const isGreen = ({ hue }) => hue >= 65 && hue <= 150;
const colours = (text) => (text.match(COLOR) ?? []).map(parse).filter(Boolean);

/* A gradient between solid colours is a bevel: use its strongest colour. One that fades out is a scrim or a mask. */
function flatten(value) {
	/* Glows behind the content. */
	if (/^radial-gradient\(/.test(value) && !value.includes('url(')) return 'none';
	if (!/^(repeating-)?(linear|radial)-gradient\([^;]*\)$/.test(value) || /url\(|\),\s*(linear|radial)/.test(value)) return null;
	const stops = colours(value);
	if (stops.length < 2 || value.includes('transparent') || stops.some((stop) => stop[3] < 0.15)) return null;
	const [r, g, b, a] = stops.reduce((best, stop) => (describe(stop).chroma > describe(best).chroma ? stop : best));
	const colour = webBackground([r, g, b, a]) ?? `rgba(${r}, ${g}, ${b}, ${round(a)})`;
	return `linear-gradient(${colour}, ${colour})`;
}

export const web = {
	roleOf(property, roleOf) {
		if (property.startsWith('background')) return webBackground;
		if (roleOf(property) === foreground) return webForeground;
	},

	normalise(property, value) {
		if (scaleStep(property, value)) return '';
		if (property.startsWith('--') || value.includes('url(')) return value;
		if (property === 'background-image' && flatten(value)) return '';
		return value.replace(/\b(white|black)\b/g, (name) => NAMED[name]);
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

		const flat = flatten(get('background-image').replace(/\b(white|black)\b/g, (name) => NAMED[name]));
		if (flat) set('background-image', flat);

		for (const corner of ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius',
			'border-start-start-radius', 'border-start-end-radius', 'border-end-start-radius', 'border-end-end-radius']) {
			const size = get(corner);
			if (/^[1-5](\.\d+)?px$/.test(size)) set(corner, 'var(--web-radius)');
		}
		if (get('text-transform') === 'uppercase') set('text-transform', 'none');
		if (/^(0?\.[2-9]|[1-9])/.test(get('letter-spacing'))) set('letter-spacing', 'normal');
		if (get('text-shadow') && get('text-shadow') !== 'none') set('text-shadow', 'none');
	},
};
