import { useEffect, useRef, useState } from 'react';
import { Spinner } from '@heroui/react';

const DEFAULT_SITE_KEY = '0x4AAAAAAGnd69f0tcxkW-Vh';
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || DEFAULT_SITE_KEY;
const SCRIPT_POLL_INTERVAL_MS = 100;
const SCRIPT_POLL_ATTEMPTS = 300;
const TURNSTILE_SCRIPT_ID = 'turnstile-api-script';
const TURNSTILE_SCRIPT_URL =
	'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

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
	const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
	const [retryKey, setRetryKey] = useState(0);
	onTokenRef.current = props.onToken;

	const retry = () => {
		onTokenRef.current('');
		setStatus('loading');

		if (!window.turnstile) {
			document.getElementById(TURNSTILE_SCRIPT_ID)?.remove();
			const script = document.createElement('script');
			script.id = TURNSTILE_SCRIPT_ID;
			script.src = `${TURNSTILE_SCRIPT_URL}&retry=${Date.now()}`;
			script.async = true;
			script.defer = true;
			document.head.appendChild(script);
		}

		setRetryKey(key => key + 1);
	};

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
				} else {
					setStatus('error');
				}
				return;
			}

			try {
				containerRef.current.replaceChildren();
				widgetId = api.render(containerRef.current, {
					sitekey: SITE_KEY,
					action: props.action,
					theme: props.theme ?? 'auto',
					language: 'zh-cn',
					size: 'flexible',
					callback: token => onTokenRef.current(token),
					'expired-callback': () => onTokenRef.current(''),
					'error-callback': () => {
						if (cancelled) return;
						onTokenRef.current('');
						setStatus('error');
					}
				});
				setStatus('ready');
			} catch {
				onTokenRef.current('');
				setStatus('error');
			}
		};

		mount();

		return () => {
			cancelled = true;
			if (timer !== undefined) window.clearTimeout(timer);
			if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
			containerRef.current?.replaceChildren();
		};
	}, [props.action, props.resetKey, props.theme, retryKey]);

	return (
		<div
			id={props.id}
			className={`relative ${
				status === 'ready' ? '' : 'min-h-[65px] rounded-xl border border-border/70 bg-surface'
			} ${props.className ?? ''}`}
			aria-label="人机验证"
		>
			<div ref={containerRef} className={status === 'ready' ? undefined : 'hidden'} />
			{status === 'loading' && (
				<div
					className="flex min-h-[65px] items-center gap-2 px-4 text-sm opacity-70"
					aria-live="polite"
				>
					<Spinner size="sm" color="current" aria-hidden="true" className="shrink-0" />
					<span>正在加载人机验证…</span>
				</div>
			)}
			{status === 'error' && (
				<div className="flex min-h-[65px] flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
					<span className="min-w-0 flex-1 text-danger-soft-foreground" aria-live="polite">
						人机验证加载失败，请检查网络后重试。
					</span>
					<button
						type="button"
						className="shrink-0 rounded-lg border border-danger/30 px-3 py-1.5 text-xs font-medium text-danger transition-colors hover:bg-danger/10"
						onClick={retry}
					>
						重新加载
					</button>
				</div>
			)}
		</div>
	);
}
