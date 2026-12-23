/* The curve of a SwiftUI spring, with a slight overshoot. */
const SPRING = 'linear(0, 0.075, 0.237, 0.421, 0.59, 0.73, 0.836, 0.911, 0.96, 0.99, 1.006, 1.013, 1.015, 1.014, 1.012, 1.009, 1.006, 1.004, 1.002, 1.001, 1)';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Slides the selection when another tab is selected. CSS places it (`::after` of the tabs), and
 * this only moves it with a transform, which keeps running while Steam is busy opening a page.
 */
export function slideSelection(bar) {
	let last;
	let animation;
	const sync = () => {
		const tabs = bar.firstElementChild;
		if (!tabs) return;
		const style = getComputedStyle(tabs, '::after');
		const left = parseFloat(style.left);
		const width = parseFloat(style.width);
		if (last?.left === left && last.width === width) return;
		const from = last && { ...last };
		last = { left, width };
		/* It has no width while nothing is selected. */
		if (!from?.width || !width || reducedMotion.matches) return animation?.cancel();

		/* Another tab was picked halfway: carry on from where the selection is now. */
		if (animation?.playState === 'running') {
			const now = new DOMMatrix(style.transform);
			from.left += now.e;
			from.width *= now.a;
		}
		animation?.cancel();
		animation = tabs.animate(
			{ transform: [`translateX(${from.left - left}px) scaleX(${from.width / width})`, 'translateX(0) scaleX(1)'] },
			{ duration: 500, easing: SPRING, pseudoElement: '::after' },
		);
	};
	new MutationObserver(sync).observe(bar, { subtree: true, childList: true, attributeFilter: ['class'] });
	sync();
}
