import { get } from '~/utils/requests';

/** 查询阿里云账户可用余额。 */
export function getBalance() {
	return get<number>('/bss/balance');
}
