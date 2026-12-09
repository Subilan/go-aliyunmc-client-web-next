import { fetchEventSource } from '@microsoft/fetch-event-source';
import { BASE_URL } from '~/utils/requests';

interface TaskSSEHandlers {
	onOutput: (step: number, output: string) => void;
	onStatusChange: (status: string) => void;
	onDone: (success: boolean, error: string) => void;
	onError: (err: any) => void;
}

interface StateSSEHandlers {
	onEvent: (event: string, data: unknown) => void;
	onError: (err: any) => void;
}

interface TaskSSEOptions {
	/** 初次连接携带的 Last-Event-ID；0 表示从已持久化输出开始回放。 */
	lastEventId?: string | number;
}

export function connectTaskSSE(
	taskId: number,
	handlers: TaskSSEHandlers,
	options: TaskSSEOptions = {}
): () => void {
	const controller = new AbortController();

	// 与库内部的 last-event-id 同名，避免产生两个大小写不同的头。
	const headers: Record<string, string> = {};
	if (options.lastEventId !== undefined) {
		headers['last-event-id'] = String(options.lastEventId);
	}

	fetchEventSource(`${BASE_URL}/task/${taskId}/output`, {
		signal: controller.signal,
		credentials: 'include',
		headers,
		async onopen(response) {
			// 204 表示已消费到 task_done；必须 abort，否则库会对空 body 抛错并持续重试。
			if (response.status === 204) {
				controller.abort();
				return;
			}

			if (response.ok) return;
			const error = new Error(`SSE connection failed: ${response.status}`);
			// 4xx（如任务不存在）重试无意义；5xx/网关错误交给库自动重试。
			if (response.status >= 400 && response.status < 500) {
				handlers.onError(error);
				controller.abort();
				return;
			}
			throw error;
		},
		onmessage(event) {
			try {
				const data = JSON.parse(event.data);
				switch (event.event) {
					case 'task_output':
						handlers.onOutput(data.step, data.output);
						break;
					case 'task_status_update':
						handlers.onStatusChange(data);
						break;
					case 'task_done':
						handlers.onDone(data.success, data.error);
						break;
				}
			} catch {
				// skip unparseable events
			}
		},
		onerror(err) {
			handlers.onError(err);
			// Don't abort — let the library retry automatically.
		}
	});

	return () => controller.abort();
}

/**
 * 通过一条 SSE 连接订阅全部 lab 状态。
 * HTTP/1.1 浏览器通常只允许每个源 6 条连接；多个长连接会挤占普通 REST 请求。
 */
export function connectStateSSE(handlers: StateSSEHandlers): () => void {
	const controller = new AbortController();

	fetchEventSource(`${BASE_URL}/state/watch`, {
		signal: controller.signal,
		credentials: 'include',
		async onopen(response) {
			if (response.ok) return;
			const error = new Error(`SSE connection failed: ${response.status}`);
			if (response.status >= 400 && response.status < 500) {
				handlers.onError(error);
				controller.abort();
				return;
			}
			throw error;
		},
		onmessage(event) {
			try {
				handlers.onEvent(event.event, JSON.parse(event.data));
			} catch {
				// skip unparseable events
			}
		},
		onerror(err) {
			handlers.onError(err);
			// 5xx/网络错误交给 fetch-event-source 自动重试。
		}
	});

	return () => controller.abort();
}
