import { post, get } from '~/utils/requests';
import type { Task } from '~/types/Task';

export interface TaskListParams {
	status?: string;
	sort?: string;
	order?: 'asc' | 'desc';
	limit?: number;
	offset?: number;
}

export interface TaskListResponse {
	tasks: Task[];
	total: number;
}

export interface TaskStats {
	total: number;
	successCount: number;
	lastCompletedAt: string | null;
	lastStartedAt: string | null;
	lastStartedBy: number | null;
	lastStartedUser: { ID: number; username: string } | null;
	totalRuntimeSec: number;
}

export interface TaskDefinition {
	timeout: number;
	type: string;
	exclusive: boolean;
	exclusiveGroup: string;
	role: string;
}

/** 触发任务后返回的内容：任务本身，加上该任务类型的静态总步数。 */
export interface TriggeredTask extends Task {
	total_steps: number;
}

export function triggerTask(type: string, args: Record<string, any>) {
	return post<TriggeredTask>('/task/trigger', { type, args });
}

export function getTask(id: number) {
	return get<Task>('/task/' + id);
}

export function getTaskDefinition(taskType: string) {
	return get<TaskDefinition>('/task/definition/' + taskType);
}

/** 查询任务列表（管理端）。 */
export function listTasks(params: TaskListParams = {}) {
	return get<TaskListResponse>('/task/s', {
		status: params.status || undefined,
		sort: params.sort ?? 'created_at',
		order: params.order ?? 'desc',
		limit: params.limit ?? 20,
		offset: params.offset ?? 0
	});
}

/** 任务概览统计。 */
export function getTaskStats() {
	return get<TaskStats>('/task/stats');
}

/**
 * 请求中止一个正在执行的任务。
 * 后端成功时返回 202 空响应体，因此使用 allowEmpty。
 */
export function interruptTask(id: number) {
	return post<null>(`/task/${id}/interrupt`, {}, { allowEmpty: true });
}