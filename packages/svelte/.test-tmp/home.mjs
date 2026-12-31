import * as $ from 'svelte/internal/server';

export default function Home($$renderer, $$props) {
	const uid = $.props_id($$renderer);

	const WIDTHS = {
		thin: 0.9,
		light: 1.35,
		regular: 2,
		bold: 3,
		solid: 2,
		duotone: 2,
		sharp: 2
	};

	let {
		size = 24,
		color = 'currentColor',
		weight = 'regular',
		strokeWidth,
		label,
		$$slots,
		$$events,
		...rest
	} = $$props;

	const maskId = $.derived(() => `ca-solid-mask-${uid}`);
	const isSolid = $.derived(() => weight === 'solid');
	const isDuotone = $.derived(() => weight === 'duotone');
	const width = $.derived(() => strokeWidth ?? WIDTHS[weight] ?? 2);
	const cap = $.derived(() => weight === 'sharp' ? 'butt' : 'round');
	const join = $.derived(() => weight === 'sharp' ? 'miter' : 'round');
	const bodyFill = $.derived(() => isDuotone() ? `var(--ca-accent, ${color})` : undefined);
	const bodyOpacity = $.derived(() => isDuotone() ? 0.25 : undefined);

	$$renderer.push(`<svg${$.attributes(
		{
			xmlns: 'http://www.w3.org/2000/svg',
			viewBox: '0 0 24 24',
			'data-icon': 'home',
			width: size,
			height: size,
			fill: isSolid() ? color : 'none',
			stroke: isSolid() ? 'none' : color,
			'stroke-width': isSolid() ? undefined : width(),
			'stroke-linecap': isSolid() ? undefined : cap(),
			'stroke-linejoin': isSolid() ? undefined : join(),
			'aria-hidden': label ? undefined : 'true',
			role: label ? 'img' : undefined,
			'aria-label': label || undefined,
			...rest
		},
		void 0,
		void 0,
		void 0,
		3
	)}>`);

	if (label) {
		$$renderer.push(`<!--[0--><title>${$.escape(label)}</title>`);
	} else {
		$$renderer.push('<!--[-1-->');
	}

	$$renderer.push(`<!--]-->`);

	if (isSolid()) {
		$$renderer.push(`<!--[0--><defs><mask${$.attr('id', maskId())} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><g fill="#ffffff" stroke="none"><path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z"></path></g><g fill="#000000" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path data-role="detail" d="M10 20.5 V14.5 H14 V20.5"></path></g></mask></defs><g mask="url(#${$.escape(maskId(), true)})"><path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z"></path></g>`);
	} else {
		$$renderer.push(`<!--[-1--><path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z"${$.attr('fill', bodyFill())}${$.attr('fill-opacity', bodyOpacity())}></path><path data-role="detail" d="M10 20.5 V14.5 H14 V20.5"></path>`);
	}

	$$renderer.push(`<!--]--></svg>`);
}