import { post } from '~/utils/requests';

export default async function changePassword(oldPassword: string, newPassword: string) {
	return post(
		'/user/change-password',
		{
			oldPassword,
			newPassword
		},
		// 原密码错误的 401 不应被视为登录失效而跳转登录页。
		{ skipAuthRedirect: true }
	);
}
