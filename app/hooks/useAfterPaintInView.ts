import { useEffect, useState, type RefObject } from 'react';

/**
 * 等到首屏至少完成两次绘制后，再观察目标是否接近视口。
 * 目标已经接近时立即触发；还在首屏下方时，等用户滚动接近后再触发。
 */
export function useAfterPaintInView<T extends Element>(
	ref: RefObject<T | null>,
	rootMargin = '200px 0px'
) {
	const [ready, setReady] = useState(false);

	useEffect(() => {
		if (ready) return;

		let firstFrame = 0;
		let secondFrame = 0;
		let observer: IntersectionObserver | null = null;

		firstFrame = requestAnimationFrame(() => {
			secondFrame = requestAnimationFrame(() => {
				const element = ref.current;
				if (!element || typeof IntersectionObserver === 'undefined') {
					setReady(true);
					return;
				}

				observer = new IntersectionObserver(
					entries => {
						if (!entries.some(entry => entry.isIntersecting)) return;
						observer?.disconnect();
						setReady(true);
					},
					{ rootMargin }
				);
				observer.observe(element);
			});
		});

		return () => {
			cancelAnimationFrame(firstFrame);
			cancelAnimationFrame(secondFrame);
			observer?.disconnect();
		};
	}, [ready, ref, rootMargin]);

	return ready;
}
