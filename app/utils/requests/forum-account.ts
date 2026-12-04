import type { ForumAccount } from '~/types/ForumAccount';
import { get, patch } from '~/utils/requests';

export function getForumAccount() {
	return get<ForumAccount>('/user/forum-account');
}

export function updateForumAccountNickname(nickname: string | null) {
	return patch<ForumAccount>('/user/forum-account', { nickname });
}
