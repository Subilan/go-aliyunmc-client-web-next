import { currentLocationPath, navigate } from "~/utils/navigate";
import { Auth } from "~/utils/auth";
import { buildLoginPath, isLoginPath } from '~/utils/login-redirect';

export const BASE_URL = import.meta.env.DEV ? '/api/lab-v1' : 'https://api.seatide.net/lab-v1';

export type Resp<T = any> =
	| { data: null; error: string; status: number }
	| { data: T; error: null; status: number };

let redirectingToLogin = false;

export interface RequestConfig {
	/**
	 * 收到 401 时不触发全局登录跳转。
	 * 用于校验当前密码这类请求：401 代表凭据错误，而不是会话失效。
	 */
	skipAuthRedirect?: boolean;
	/**
	 * 允许成功响应没有 JSON 响应体（例如返回 202 的任务中止接口）。
	 * 默认情况下空响应体会被视为「未知返回结构」。
	 */
	allowEmpty?: boolean;
}

export function resetLoginRedirect() {
	redirectingToLogin = false;
}

export function setLoginRedirecting() {
	redirectingToLogin = true;
}

async function req<T = any>(
	url: string,
	options: RequestInit,
	config: RequestConfig = {}
): Promise<Resp<T>> {
	// fetch 在网络中断/代理不可用时会直接 reject。请求层统一以 {data, error} 元组
	// 表达失败，避免 Promise.all 内的单个请求 reject 让整批数据（以及 loading 状态）
	// 永远停在半途。
	let result: Response;
	try {
		result = await fetch(BASE_URL + url, {
			...options,
			credentials: 'include'
		});
	} catch {
		return { data: null, error: '网络连接失败，请稍后重试', status: 0 };
	}

	if (result?.status && result.status >= 500) {
		console.error(`Request to ${url} failed with 5xx status ${result.status}`);
	}

	if (result.status && result.status === 401 && !config.skipAuthRedirect && !redirectingToLogin) {
		const currentPath = currentLocationPath();
		// 登录页自身的 401（如密码错误）交给表单提示，不触发跳转
		if (!isLoginPath(currentPath)) {
			redirectingToLogin = true;
			Auth.clearCache();
			navigate(buildLoginPath(currentPath), { replace: true });
		}
	}

	let json: any = null;
	let text = '';
	try {
		text = await result.text();
		if (text.trim()) {
			json = JSON.parse(text);
		}
	} catch (e) {
		console.error(`Request to ${url} returned an invalid JSON response`);
	}

	if (!result.ok) {
		const details =
			typeof json?.details === 'string' && json.details
				? json.details
				: text.trim() || result.statusText || `请求失败（HTTP ${result.status}）`;
		return { data: null, error: details, status: result.status };
	}

	if (json === null) {
		if (config.allowEmpty && text.trim() === '') {
			return { data: null as unknown as T, error: null, status: result.status };
		}
		return { data: null, error: '未知返回结构', status: result.status };
	}

	return { data: json.data, error: null, status: result.status };
}

/**
 * 向url发送一个GET请求
 * @param url
 * @param params 可选的查询参数，以对象形式传入
 * @returns 响应
 */
export function get<T = any>(
	url: string,
	params?: Record<string, string | number | undefined>,
	config?: RequestConfig
) {
	let fullUrl = url;
	if (params) {
		const search = new URLSearchParams();
		for (const [k, v] of Object.entries(params)) {
			if (v !== undefined) search.set(k, String(v));
		}
		const qs = search.toString();
		if (qs) fullUrl += '?' + qs;
	}
	return req<T>(
		fullUrl,
		{
			method: 'get'
		},
		config
	);
}

/**
 * 向url发送一个请求体为body的POST请求。请求体类型固定为JSON
 * @param url
 * @param body
 * @returns 响应
 */
export function post<T = any>(
	url: string,
	body: Record<string, any>,
	config?: RequestConfig
) {
	return req<T>(
		url,
		{
			method: 'post',
			headers: {
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(body)
		},
		config
	);
}

/**
 * 向url发送一个请求体为body的PATCH请求。请求体类型固定为JSON
 */
export function patch<T = any>(url: string, body: Record<string, any>) {
	return req<T>(url, {
		method: 'PATCH',
		headers: {
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(body)
	});
}

/**
 * 向url发送一个DELETE请求
 * @param url
 * @returns 是否成功
 */
export async function del(url: string) {
	const result = await req(url, {
		method: 'delete'
	});

	return result.error === null;
}

/** 与 del 相同，但返回完整响应，便于把后端错误信息展示给用户。 */
export function delResp<T = any>(url: string) {
	return req<T>(url, {
		method: 'delete'
	});
}

export async function put(url: string, body: Record<string, any>) {
	const result = await req(url, {
		method: 'put',
		headers: {
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(body)
	});

	return result.error === null;
}
