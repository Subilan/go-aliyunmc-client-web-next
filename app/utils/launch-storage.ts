import type { LaunchMode } from '~/components/home/launch-dialog';

const STORAGE_KEY = 'seatide-home-launch';
// 启动任务通常在几分钟内结束；超过这个时间的记录大概率已经失效，直接忽略。
const MAX_AGE_MS = 15 * 60 * 1000;

const LAUNCH_MODES: LaunchMode[] = ['oneclick', 'start_server', 'deploy', 'start_instance'];

export interface StoredLaunchState {
	taskId: number;
	mode: LaunchMode;
	savedAt: number;
}

function isLaunchMode(value: unknown): value is LaunchMode {
	return typeof value === 'string' && LAUNCH_MODES.includes(value as LaunchMode);
}

/** 记录正在进行的启动任务，页面刷新后可以继续跟踪进度。 */
export function saveLaunchState(taskId: number, mode: LaunchMode): void {
	try {
		const state: StoredLaunchState = { taskId, mode, savedAt: Date.now() };
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch {
		// 存储不可用（隐私模式、配额已满）时静默忽略，不影响启动流程。
	}
}

/** 读取刷新前留下的启动任务；过期或格式不合法时清除并返回 null。 */
export function loadLaunchState(): StoredLaunchState | null {
	try {
		const raw = sessionStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<StoredLaunchState>;
		if (
			typeof parsed.taskId !== 'number' ||
			!Number.isInteger(parsed.taskId) ||
			parsed.taskId <= 0 ||
			!isLaunchMode(parsed.mode) ||
			typeof parsed.savedAt !== 'number' ||
			Date.now() - parsed.savedAt > MAX_AGE_MS
		) {
			clearLaunchState();
			return null;
		}
		return { taskId: parsed.taskId, mode: parsed.mode, savedAt: parsed.savedAt };
	} catch {
		return null;
	}
}

/** 任务结束或放弃跟踪时清除记录。 */
export function clearLaunchState(): void {
	try {
		sessionStorage.removeItem(STORAGE_KEY);
	} catch {
		// ignore
	}
}