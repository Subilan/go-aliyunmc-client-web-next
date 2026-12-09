import { useEffect, useRef } from 'react';

const DEFAULT_SITE_KEY = '0x4AAAAAAGnd69f0tcxkW-Vh';
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || DEFAULT_SITE_KEY;
const SCRIPT_POLL_INTERVAL_MS = 100;
const SCRIPT_POLL_ATTEMPTS = 150;

interface TurnstileRenderOptions {
	sitekey: string;
	action: string;
	theme: 'auto' | 'light' | 'dark';
	language: string;
	size: 'normal' | 'compact' | 'flexible';
	callback: (token: string) => void;
	'expired-callback': () => void;
	'error-callback': () => void;
}

interface TurnstileApi {
	render(container: HTMLElement, options: TurnstileRenderOptions): string;
	remove(widgetId: string): void;
	reset(widgetId: string): void;
}

declare global {
	interface Window {
		turnstile?: TurnstileApi;
	}
}

export default function TurnstileWidget(props: {
	action: string;
	onToken: (token: string) => void;
	resetKey?: number;
	theme?: 'auto' | 'light' | 'dark';
	id?: string;
	className?: string;
}) {
	const containerRef = useRef<HTMLDivElement>(null);
	const onTokenRef = useRef(props.onToken);
	onTokenRef.current = props.onToken;

	useEffect(() => {
		let cancelled = false;
		let attempts = 0;
		let timer: number | undefined;
		let widgetId: string | undefined;

		const mount = () => {
			if (cancelled || !containerRef.current) return;
			const api = window.turnstile;
			if (!api) {
				if (attempts++ < SCRIPT_POLL_ATTEMPTS) {
					timer = window.setTimeout(mount, SCRIPT_POLL_INTERVAL_MS);
				}
				return;
			}

			containerRef.current.replaceChildren();
			widgetId = api.render(containerRef.current, {
				sitekey: SITE_KEY,
				action: props.action,
				theme: props.theme ?? 'auto',
				language: 'zh-cn',
				size: 'flexible',
				callback: token => onTokenRef.current(token),
				'expired-callback': () => onTokenRef.current(''),
				'error-callback': () => onTokenRef.current('')
			});
		};

		mount();

		return () => {
			cancelled = true;
			if (timer !== undefined) window.clearTimeout(timer);
			if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
			containerRef.current?.replaceChildren();
		};
	}, [props.action, props.resetKey, props.theme]);

	return (
		<div
			id={props.id}
			ref={containerRef}
			className={`min-h-[65px] ${props.className ?? ''}`}
			aria-label="人机验证"
		/>
	);
}
