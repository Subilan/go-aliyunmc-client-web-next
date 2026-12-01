import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '~/hooks/useMediaQuery';

// 删除比敲入更快，阶段切换的转场才显得利落。
const TYPE_MS = 40;
const DELETE_MS = 18;

function sharedPrefixLength(a: string, b: string) {
	let i = 0;
	while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
	return i;
}

/**
 * 打字机文本：文本变化时先逐字回删到与新文本的公共前缀，再逐字敲出新内容。
 * 公共前缀保留不动，避免「欢迎回来，dev」之类的问候在切换时整行闪烁。
 * 屏幕阅读器读取的是完整文本，逐字动画只影响视觉。
 */
export default function TypewriterText(props: { text: string }) {
	const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
	const [displayed, setDisplayed] = useState('');
	const [typing, setTyping] = useState(false);
	const displayedRef = useRef('');

	useEffect(() => {
		if (reduceMotion) {
			displayedRef.current = props.text;
			setDisplayed(props.text);
			setTyping(false);
			return;
		}

		let cancelled = false;
		let timer: number | undefined;

		const step = () => {
			if (cancelled) return;
			const target = props.text;
			const current = displayedRef.current;
			const shared = sharedPrefixLength(current, target);

			let next: string;
			let delay: number;
			if (current.length > shared) {
				next = current.slice(0, -1);
				delay = DELETE_MS;
			} else if (current.length < target.length) {
				next = target.slice(0, current.length + 1);
				delay = TYPE_MS;
			} else {
				setTyping(false);
				return;
			}

			displayedRef.current = next;
			setDisplayed(next);
			setTyping(true);
			timer = window.setTimeout(step, delay);
		};

		// 立即先走一步：文本刚切换时，这一帧就开始回删或敲入。
		step();

		return () => {
			cancelled = true;
			if (timer !== undefined) window.clearTimeout(timer);
		};
	}, [props.text, reduceMotion]);

	return (
		<span>
			<span aria-hidden="true">
				{displayed}
				{typing && <span className="typewriter-caret" />}
			</span>
			<span className="sr-only">{props.text}</span>
		</span>
	);
}