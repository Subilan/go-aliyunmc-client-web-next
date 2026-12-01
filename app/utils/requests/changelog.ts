import { get, post, patch, delResp } from '~/utils/requests';

export interface ChangelogItem {
	id: number;
	created_at: string;
	updated_at: string;
	title: string;
	body: string;
	category: 'platform' | 'server';
	like_count: number;
	liked: boolean;
}

export interface ChangelogQueryResult {
	items: ChangelogItem[];
	total: number;
	page: number;
	pageSize: number;
}

export function getChangelogs(params?: {
	sortBy?: 'asc' | 'desc';
	page?: number;
	pageSize?: number;
	category?: 'platform' | 'server';
}) {
	return get<ChangelogQueryResult>('/changelogs', {
		sortBy: params?.sortBy ?? 'desc',
		page: params?.page ?? 1,
		pageSize: params?.pageSize ?? 20,
		category: params?.category
	});
}

export function toggleLike(id: number) {
	return post<{ liked: boolean; like_count: number }>(`/changelog/${id}/like`, {});
}

export interface ChangelogInput {
	title: string;
	body: string;
	category: ChangelogItem['category'];
}

/** 创建一条更新日志（管理端）。 */
export function createChangelog(input: ChangelogInput) {
	return post<ChangelogItem>('/changelog', input);
}

/** 更新一条更新日志。后端只会写入非空字段。 */
export function updateChangelog(id: number, input: Partial<ChangelogInput>) {
	return patch<null>(`/changelog/${id}`, input);
}

/** 删除一条更新日志。 */
export function deleteChangelog(id: number) {
	return delResp<null>(`/changelog/${id}`);
}

export function categoryText(category: ChangelogItem['category']) {
	switch (category) {
		case 'platform':
			return '玩家中心';
		case 'server':
			return '服务器';
		default:
			return '';
	}
}