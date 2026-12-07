import { delResp, get, post, type Resp } from '~/utils/requests';
import type { WhitelistEntry } from '~/types/WhitelistEntry';

export async function bindWhitelist(name: string) {
	return post('/user/whitelist/bind', { name });
}

export async function unbindWhitelist() {
	return post('/user/whitelist/unbind', {});
}

export interface ListWhitelistParams {
	/** 匹配游戏名模糊或 UUID 精确。 */
	keyword?: string;
	active?: 'true' | 'false';
	limit: number;
	offset: number;
}

export interface ListWhitelistResponse {
	items: WhitelistEntry[];
	total: number;
}

export function listWhitelist(params: ListWhitelistParams): Promise<Resp<ListWhitelistResponse>> {
	return get<ListWhitelistResponse>('/whitelist', {
		keyword: params.keyword,
		active: params.active,
		limit: params.limit,
		offset: params.offset
	});
}

/**
 * 新增或重新启用一个白名单条目。
 * 不传 uuid 时由服务端按游戏名向 Mojang 解析。
 */
export function addWhitelist(body: {
	name: string;
	uuid?: string;
}): Promise<Resp<WhitelistEntry>> {
	return post<WhitelistEntry>('/whitelist', body);
}

/** 停用条目并清空指向它的用户绑定；条目不会被物理删除。 */
export function deactivateWhitelist(uuid: string): Promise<Resp<null>> {
	return delResp<null>(`/whitelist/${encodeURIComponent(uuid)}`);
}
