import { get, post } from '~/utils/requests';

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

export function categoryText(category: ChangelogItem['category']) {
	switch (category) {
		case 'platform':
			return '平台';
		case 'server':
			return '服务器';
		default:
			return '';
	}
}