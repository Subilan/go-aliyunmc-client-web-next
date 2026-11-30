import { isRouteErrorResponse, useRouteError } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createRoot } from 'react-dom/client';

import './app.css';
import { router } from '~/routes';
import { ThemeProvider } from '~/contexts/theme';
import { ToastHost } from '~/components/toast';
export { Toast } from '~/components/toast';

function App() {
	return (
		<ThemeProvider>
			<ToastHost />
			<RouterProvider router={router} />
		</ThemeProvider>
	);
}

createRoot(document.getElementById('root')!).render(<App />);

export function ErrorBoundary() {
	const error = useRouteError();
	const jackpot = typeof window !== 'undefined' && window.innerWidth > 1000 && Math.random() > 0.99;
	const message = 'O' + 'o'.repeat(jackpot ? 100 : Math.round(Math.random() * 8) + 1) + 'ps!';
	let details = '此页面遇到了问题，请稍后再试。';
	let stack: string | undefined;

	if (isRouteErrorResponse(error)) {
		details =
			error.status === 404 ? '此页面不存在，请检查 URL 拼写' : error.statusText || details;
	} else if (error && error instanceof Error) {
		if (error.message.trim() === 'Failed to fetch') {
			details = '我们暂时无法连接到服务器，请稍候再试';
		} else {
			details = error.message;
			stack = error.stack;
		}
	}

	return (
		<div className="flex min-h-dvh items-center justify-center px-6">
			<main className="w-full max-w-2xl">
				<div className="mb-3 inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent-soft-foreground">
					Seatide Player Hub
				</div>
				<h1 className="text-4xl font-semibold tracking-tight wrap-break-word">{message}</h1>
				<p className="mt-3 text-lg text-muted">{details}</p>
				{jackpot && (
					<p className="mt-2 text-sm text-muted">（你抽到了 1% 概率的隐藏款！请联系服主领取奖励）</p>
				)}
				{stack && (
					<pre className="mt-6 w-full overflow-x-auto rounded-xl bg-surface-secondary p-4 text-xs">
						<code>{stack}</code>
					</pre>
				)}
			</main>
		</div>
	);
}