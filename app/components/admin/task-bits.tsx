import { Chip } from '@heroui/react';
import type { Task } from '~/types/Task';

export const TASK_TYPE_LABELS: Record<string, string> = {
	test: '测试',
	deploy: '部署环境',
	backup: '备份',
	archive: '归档',
	create_instance: '创建实例',
	oneclick_start_game: '一键启动游戏',
	start_server: '启动服务器',
	stop_server: '停止服务器'
};

export function taskTypeLabel(type: string) {
	return TASK_TYPE_LABELS[type] ?? type;
}

const TASK_STATUS_META: Record<
	Task['status'],
	{ label: string; color: 'default' | 'accent' | 'success' | 'danger' | 'warning' }
> = {
	created: { label: '排队中', color: 'default' },
	running: { label: '运行中', color: 'accent' },
	success: { label: '成功', color: 'success' },
	failed: { label: '失败', color: 'danger' }
};

export function taskStatusLabel(status: Task['status']) {
	return TASK_STATUS_META[status]?.label ?? status;
}

export function TaskStatusChip(props: { status: Task['status']; size?: 'sm' | 'md' }) {
	const meta = TASK_STATUS_META[props.status];
	if (!meta) return <Chip size={props.size ?? 'sm'}>{props.status}</Chip>;
	return (
		<Chip size={props.size ?? 'sm'} variant="soft" color={meta.color}>
			{meta.label}
		</Chip>
	);
}

/** 任务耗时（秒），未结束时返回 null。 */
export function taskDurationSeconds(task: Task): number | null {
	if (!task.startAt || !task.endAt) return null;
	const started = new Date(task.startAt).getTime();
	const ended = new Date(task.endAt).getTime();
	if (Number.isNaN(started) || Number.isNaN(ended)) return null;
	return Math.max(0, (ended - started) / 1000);
}
