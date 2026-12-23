/*
 * Liquid Glass refraction. Chromium accepts an SVG filter in backdrop-filter, so each glass
 * control gets a displacement map of its own rounded shape: flat in the middle, bending
 * what is behind it towards the rim.
 */
const SVG = 'http://www.w3.org/2000/svg';
const BEZEL = 11;
const STRENGTH = 26;
let host;
let nextId = 0;

function displacementMap(width, height, radius) {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d');
	const image = context.createImageData(width, height);
	const halfW = width / 2;
	const halfH = height / 2;

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const px = x + 0.5 - halfW;
			const py = y + 0.5 - halfH;
			const qx = Math.abs(px) - (halfW - radius);
			const qy = Math.abs(py) - (halfH - radius);
			let nx = 0;
			let ny = 0;
			let outside;
			if (qx > 0 && qy > 0) {
				const length = Math.hypot(qx, qy) || 1;
				outside = length - radius;
				nx = (qx / length) * Math.sign(px);
				ny = (qy / length) * Math.sign(py);
			} else if (qx > qy) {
				outside = qx - radius;
				nx = Math.sign(px);
			} else {
				outside = qy - radius;
				ny = Math.sign(py);
			}
			const t = Math.min(1, Math.max(0, 1 + outside / BEZEL));
			const bend = t * t * t;
			const i = (y * width + x) * 4;
			image.data[i] = 128 - nx * bend * 127;
			image.data[i + 1] = 128 - ny * bend * 127;
			image.data[i + 2] = 128;
			image.data[i + 3] = 255;
		}
	}
	context.putImageData(image, 0, 0);
	return canvas.toDataURL();
}

function element(name, attributes, ...children) {
	const node = document.createElementNS(SVG, name);
	for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
	node.append(...children);
	return node;
}

export function attachLens(target) {
	if (!host) {
		host = element('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' });
		document.body.append(host);
	}
	const id = `tahoe-lens-${nextId++}`;
	const map = element('feImage', { x: 0, y: 0, result: 'map', preserveAspectRatio: 'none' });
	const filter = element(
		'filter',
		{ id, x: 0, y: 0, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' },
		map,
		element('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 2.5, result: 'soft' }),
		element('feDisplacementMap', { in: 'soft', in2: 'map', scale: STRENGTH, xChannelSelector: 'R', yChannelSelector: 'G' }),
	);
	host.append(filter);

	let last = '';
	const observer = new ResizeObserver(() => {
		if (!target.isConnected) {
			observer.disconnect();
			filter.remove();
			return;
		}
		const width = Math.round(target.offsetWidth);
		const height = Math.round(target.offsetHeight);
		if (width < 8 || height < 8 || last === `${width}x${height}`) return;
		last = `${width}x${height}`;
		const radius = Math.min(parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0, width / 2, height / 2);
		for (const node of [filter, map]) {
			node.setAttribute('width', width);
			node.setAttribute('height', height);
		}
		map.setAttribute('href', displacementMap(width, height, radius));
		target.style.setProperty('--lens', `url(#${id})`);
	});
	observer.observe(target);
}
