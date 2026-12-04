import type { LaunchMode } from '~/components/home/launch-dialog';

const STORAGE_KEY = 'seatide-home-launch';
// 启动任务通常在几分钟内结束；超过这个时间的记录大概率已经失效，直接忽略。
const MAX_AGE_MS = 15 * 60 * 1000;

const LAUNCH_MODES: LaunchMode[] = ['oneclick', 'start_server', 'deploy', 'start_instance'];

export interface StoredLaunchState {
	taskId: number;
	mode: LaunchMode;
	savedAt: number;
	/** 该任务之前已经完成的流程步数，来自上一个任务的 step。 */
	baseSteps: number;
	/** 触发时从后端拿到的流程静态总步数；0 表示该任务不提供进度。 */
	totalSteps: number;
}

function isLaunchMode(value: unknown): value is LaunchMode {
	return typeof value === 'string' && LAUNCH_MODES.includes(value as LaunchMode);
}

/** 记录正在进行的启动任务，页面刷新后可以继续跟踪进度。 */
export function saveLaunchState(
	taskId: number,
	mode: LaunchMode,
	baseSteps: number,
	totalSteps: number
): void {
	try {
		const state: StoredLaunchState = { taskId, mode, savedAt: Date.now(), baseSteps, totalSteps };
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
			typeof parsed.baseSteps !== 'number' ||
			!Number.isInteger(parsed.baseSteps) ||
			parsed.baseSteps < 0 ||
			typeof parsed.totalSteps !== 'number' ||
			!Number.isInteger(parsed.totalSteps) ||
			parsed.totalSteps < 0 ||
			Date.now() - parsed.savedAt > MAX_AGE_MS
		) {
			clearLaunchState();
			return null;
		}
		return {
			taskId: parsed.taskId,
			mode: parsed.mode,
			savedAt: parsed.savedAt,
			baseSteps: parsed.baseSteps,
			totalSteps: parsed.totalSteps
		};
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