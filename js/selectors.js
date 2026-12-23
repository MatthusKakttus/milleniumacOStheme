/*
 * Millennium replaces each readable class name in the stylesheets with a list of Steam's names for
 * it: `.Icon` becomes `:is(.Icon, .JYjG3daoLWk-, …)`. Chromium files rules by the class they end
 * in, but not when that class is inside such a list. It then tries the rule on every element, and
 * scrolling, which creates elements all the time, stutters. This writes the lists out as plain
 * selectors, with the same matches and the same specificity.
 */
const MAX_SUBJECT = 400; /* selectors one rule may grow to */
const MAX_TOTAL = 60;
const PAD = ':not(._)'; /* matches everything, and weighs one class */

/** Splits at a separator that is outside of any brackets. */
function split(text, isSeparator) {
	const parts = [];
	let depth = 0;
	let start = 0;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (c === '\\') i++;
		else if (c === '(' || c === '[') depth++;
		else if (c === ')' || c === ']') depth--;
		else if (!depth && isSeparator(c)) {
			parts.push(text.slice(start, i));
			start = i + 1;
		}
	}
	parts.push(text.slice(start));
	return parts;
}

const list = (text) => split(text, (c) => c === ',').map((part) => part.trim());

/** The `:is()` groups outside of any other brackets, as [start, end, arguments]. */
function groups(text) {
	const found = [];
	let depth = 0;
	let open = -1;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (c === '\\') i++;
		else if (c === '(' || c === '[') {
			if (!depth++ && c === '(' && text.slice(i - 3, i) === ':is') open = i - 3;
		} else if ((c === ')' || c === ']') && !--depth && open >= 0) {
			found.push([open, i + 1, text.slice(open + 4, i)]);
			open = -1;
		}
	}
	return found;
}

/** Counts classes and types. Null for anything that is not made of plain classes and types. */
function weigh(selector) {
	if (!/^[\w\-.\s>+~]+$/.test(selector)) return null;
	const classes = (selector.match(/\./g) ?? []).length;
	const types = (selector.match(/(^|[\s>+~])[a-z]/gi) ?? []).length;
	return [classes, types];
}

/** The plain selectors a group stands for, all of equal weight, or null if it has to stay. */
function alternatives(argument) {
	const plain = [];
	for (const part of list(argument)) {
		const nested = groups(part);
		if (!nested.length) {
			plain.push(part);
			continue;
		}
		const inner = expand(part, Infinity, Infinity);
		if (inner.some((selector) => selector.includes(':is('))) return null;
		plain.push(...inner);
	}
	const weights = plain.map(weigh);
	if (weights.some((weight) => !weight)) return null;
	const classes = Math.max(...weights.map((weight) => weight[0]));
	if (weights.some((weight) => weight[1] !== weights[0][1])) return null;
	return plain.map((selector, i) => selector + PAD.repeat(classes - weights[i][0]));
}

/** Where the last compound of a selector starts. */
function subjectStart(selector) {
	const parts = split(selector, (c) => ' >+~'.includes(c));
	return selector.length - parts.at(-1).length;
}

function expand(selector, maxSubject, maxTotal) {
	let results = [selector];
	const all = groups(selector);
	const subject = subjectStart(selector);
	/* From the end, so that earlier positions stay valid. */
	for (const [start, end, argument] of all.reverse()) {
		const options = alternatives(argument);
		if (!options) continue;
		const before = selector.slice(0, start);
		/* `.a .b` can only replace a group that has nothing but the root to its left. */
		if (options.some((option) => /[\s>+~]/.test(option)) && !/^(html(\[[^\]]*\])? )?$/.test(before)) continue;
		/* A type name has to come first in its compound. */
		if (options.some((option) => /^[a-z]/i.test(option)) && /[^\s>+~]$/.test(before)) continue;
		if (results.length * options.length > (start >= subject ? maxSubject : maxTotal)) continue;
		results = results.flatMap((result) => options.map((option) => before + option + result.slice(end)));
	}
	return results;
}

export function flatten(selectorText) {
	return list(selectorText).flatMap((selector) => expand(selector, MAX_SUBJECT, MAX_TOTAL)).join(', ');
}

function flattenRules(rules) {
	for (const rule of rules) {
		if (rule.selectorText?.includes(':is(')) rule.selectorText = flatten(rule.selectorText);
		if (rule.cssRules?.length) flattenRules(rule.cssRules);
	}
}

/** Replaces each of the theme's stylesheets with a flattened copy, in the same place. */
export async function flattenStylesheets() {
	const links = [...document.querySelectorAll('link#millennium-injected[rel="stylesheet"]')];
	const texts = await Promise.all(links.map((link) => fetch(link.href).then((response) => (response.ok ? response.text() : Promise.reject(response.status)))));
	links.forEach((link, i) => {
		const style = document.createElement('style');
		style.className = 'tahoe-flat';
		style.textContent = texts[i];
		link.after(style);
		flattenRules(style.sheet.cssRules);
		link.disabled = true;
		/* When Millennium swaps a stylesheet, its copy has to go too. */
		new MutationObserver((_, observer) => {
			if (link.isConnected) return;
			style.remove();
			observer.disconnect();
		}).observe(link.parentNode, { childList: true });
	});
}
