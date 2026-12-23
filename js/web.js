import { startWebRecolor } from './web-recolor.js';
import { markParts } from './web-marks.js';

const root = document.documentElement;

if (!root.hasAttribute('data-tahoe')) {
	root.setAttribute('data-tahoe', '');
	startWebRecolor(document).then(() => markParts(document));
}
