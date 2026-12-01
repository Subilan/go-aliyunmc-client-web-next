import { get, post } from '~/utils/requests';
import type { ServerCountdownState } from '~/types/ServerCountdown';

const BASE_PATH = '/monitor/auto-archive-idle';

/** 获取关服倒计时状态。 */
export function getServerCountdown() {
	return get<ServerCountdownState>(BASE_PATH);
}

/** 暂停当前正在运行的关服倒计时。 */
export function pauseServerCountdown() {
	return post<ServerCountdownState>(`${BASE_PATH}/pause`, {});
}

/** 从暂停状态继续关服倒计时。 */
export function resumeServerCountdown() {
	return post<ServerCountdownState>(`${BASE_PATH}/resume`, {});
}

/** 使用配置的默认时长重新开始关服倒计时。 */
export function resetServerCountdown() {
	return post<ServerCountdownState>(`${BASE_PATH}/reset`, {});
}

/** 使用指定秒数重新开始关服倒计时。 */
export function setServerCountdown(remainingSeconds: number) {
	return post<ServerCountdownState>(BASE_PATH, {
		remaining_seconds: remainingSeconds
	});
}
