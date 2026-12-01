import { get } from '~/utils/requests';
import type { UserPermissions } from '~/types/UserPermissions';

/**
 * 获取当前用户的操作权限。
 * 不在此处缓存，避免切换账号后仍沿用上一个账号的权限。
 */
export function getPermissions() {
	return get<UserPermissions>('/user/permissions');
}
