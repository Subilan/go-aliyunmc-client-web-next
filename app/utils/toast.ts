import type { ReactNode } from 'react';
import { toast as baseToast } from '@heroui/react';
import type { HeroUIToastOptions, ToastPromiseOptions } from '@heroui/react';

/**
 * 全局 toast 默认自动消失时间（毫秒）。
 * HeroUI 的默认值是 4000，这里统一缩短为 3000；调用方显式传入的 timeout 仍然优先。
 */
const DEFAULT_TIMEOUT = 3000;

function withTimeout(options?: HeroUIToastOptions): HeroUIToastOptions {
	return { timeout: DEFAULT_TIMEOUT, ...options };
}

type ToastOptions = Omit<HeroUIToastOptions, 'variant'>;

export const toast = Object.assign(
	(message: ReactNode, options?: HeroUIToastOptions) =>
		baseToast(message, withTimeout(options)),
	{
		success(message: ReactNode, options?: ToastOptions) {
			return baseToast.success(message, withTimeout(options));
		},
		danger(message: ReactNode, options?: ToastOptions) {
			return baseToast.danger(message, withTimeout(options));
		},
		info(message: ReactNode, options?: ToastOptions) {
			return baseToast.info(message, withTimeout(options));
		},
		warning(message: ReactNode, options?: ToastOptions) {
			return baseToast.warning(message, withTimeout(options));
		},
		update(id: string, message: ReactNode, options?: HeroUIToastOptions) {
			return baseToast.update(id, message, withTimeout(options));
		},
		// HeroUI 自带的 promise() 在 loading 结束后固定使用它自己的 4000ms 默认值，
		// 这里复刻一份以沿用全局的 3000ms。
		promise<T>(
			promise: Promise<T> | (() => Promise<T>),
			options: ToastPromiseOptions<T>
		) {
			const promiseFn = typeof promise === 'function' ? promise() : promise;
			const loadingId = baseToast(options.loading, { isLoading: true, timeout: 0 });
			promiseFn.then(
				data =>
					baseToast.update(
						loadingId,
						typeof options.success === 'function'
							? options.success(data)
							: options.success,
						{ isLoading: false, variant: 'success', timeout: DEFAULT_TIMEOUT }
					),
				error =>
					baseToast.update(
						loadingId,
						typeof options.error === 'function' ? options.error(error) : options.error,
						{ isLoading: false, variant: 'danger', timeout: DEFAULT_TIMEOUT }
					)
			);
			return loadingId;
		},
		close(key: string) {
			return baseToast.close(key);
		},
		getQueue() {
			return baseToast.getQueue();
		},
		pauseAll() {
			return baseToast.pauseAll();
		},
		resumeAll() {
			return baseToast.resumeAll();
		},
		clear() {
			return baseToast.clear();
		}
	}
);