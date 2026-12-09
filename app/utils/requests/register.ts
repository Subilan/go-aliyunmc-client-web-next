import { post } from '~/utils/requests';
import type { User } from '~/types/User';

export default async function register(
	username: string,
	password: string,
	cfTurnstileResponse = ''
) {
	return post<User>('/user/register', {
		username,
		password,
		'cf-turnstile-response': cfTurnstileResponse
	});
}
