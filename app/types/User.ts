import type { Model } from "./Model"

export interface User extends Model {
	username: string;
	role: '' | 'operator' | 'superuser';
	banned: boolean;
	whitelist_uuid?: string;
	whitelist_name?: string;
	last_login_at: string | null;
}

export function isBasicUser(user: User) {
	return user.role === '';
}

export function roleLabel(role: User['role'] | undefined) {
	if (role === 'operator') return '管理员';
	if (role === 'superuser') return 'Admin';
	return 'Seatide 玩家';
}
