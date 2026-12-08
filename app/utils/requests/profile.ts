import type { User } from '~/types/User';
import { get, type RequestConfig } from '~/utils/requests';

export default async function getProfile(config?: RequestConfig) {
	return get<User>('/user/profile', undefined, config);
}
