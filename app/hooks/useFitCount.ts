import { useLayoutEffect, useState, type RefObject } from 'react';

interface FitCountOptions {
	itemHeight: number;
	gap: number;
	min: number;
	max: number;
}

/** 根据容器高度计算可完整容纳的固定高度行数。 */
export function useFitCount(
	ref: RefObject<HTMLElement | null>,
	options: FitCountOptions
): number {
	const { itemHeight, gap, min, max } = options;
	const [count, setCount] = useState(min);

	useLayoutEffect(() => {
		const element = ref.current;
		if (!element) return;

		let frame: number | null = null;
		const measure = () => {
			const height = element.clientHeight;
			const capacity =
				height > 0 ? Math.floor((height + gap) / (itemHeight + gap)) : min;
			const next = Math.min(max, Math.max(min, capacity));
			setCount(current => (current === next ? current : next));
		};

		const scheduleMeasure = () => {
			if (frame !== null) cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				frame = null;
				measure();
			});
		};

		measure();
		const observer = new ResizeObserver(scheduleMeasure);
		observer.observe(element);

		return () => {
			if (frame !== null) cancelAnimationFrame(frame);
			observer.disconnect();
		};
	}, [ref, itemHeight, gap, min, max]);

	return count;
}
