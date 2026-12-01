import { Outlet, redirect } from 'react-router';
import { Auth } from '~/utils/auth';
import { getPermissions } from '~/utils/requests/permissions';
import { buildLoginPath } from '~/utils/login-redirect';
import { createLoader } from '~/utils/createLoader';
import { UserContext } from '~/contexts/user';
import { PermissionsContext } from '~/contexts/permissions';
import AdminHeader from '~/components/admin/admin-header';
import type { User } from '~/types/User';

/** 只有操作员及以上角色可以进入管理端。 */
export function canAccessAdmin(user: User) {
	return user.role === 'operator' || user.role === 'superuser';
}

export const adminLoader = createLoader(async ({ request }) => {
	const user = await Auth.getUser();
	if (!user) {
		throw redirect(buildLoginPath(request.url));
	}
	if (!canAccessAdmin(user)) {
		throw redirect('/');
	}

	// 权限接口失败时仍允许进入（角色已经确认），页面会按角色做降级判断。
	const permissions = await getPermissions();

	return {
		user,
		permissions: permissions.data
	};
});

export default function AdminLayout() {
	const { user, permissions } = adminLoader.get();

	return (
		<UserContext.Provider value={user}>
			<PermissionsContext.Provider value={permissions}>
				<div className="flex min-h-dvh flex-col">
					<AdminHeader />
					<main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
						<Outlet />
					</main>
					<footer className="border-t border-separator/70 py-6">
						<div className="mx-auto max-w-7xl px-4 text-xs text-muted">
							Seatide 管理控制台 · 所有操作会记录在任务日志中
						</div>
					</footer>
				</div>
			</PermissionsContext.Provider>
		</UserContext.Provider>
	);
}
