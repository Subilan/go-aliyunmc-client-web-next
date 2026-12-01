import { createContext, useContext } from 'react';
import type { UserPermissions } from '~/types/UserPermissions';

/** 管理端当前用户的权限集合，由管理端布局的 loader 提供。 */
export const PermissionsContext = createContext<UserPermissions | null>(null);

export function usePermissions() {
	return useContext(PermissionsContext);
}
