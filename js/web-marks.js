/* Marks parts of the newer pages, which only have generated class names, for css/webkit.css. */
export function markParts(doc) {
	const mark = () => {
		const search = doc.querySelector('form[role="search"]:not([data-tahoe-search])');
		if (!search) return;
		search.dataset.tahoeSearch = '';
		/* The store's toolbar: the widest ancestor that is still a bar. */
		let bar = search;
		for (let el = search; el && el !== doc.body; el = el.parentElement) {
			const { width, height } = el.getBoundingClientRect();
			if (height > 90) break;
			if (height > 0 && width >= bar.getBoundingClientRect().width) bar = el;
		}
		bar.dataset.tahoeToolbar = '';
	};
	let queued = false;
	new MutationObserver(() => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(() => { queued = false; mark(); });
	}).observe(doc.body, { childList: true, subtree: true });
	mark();
}
