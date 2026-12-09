import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Chip, Skeleton, Spinner } from '@heroui/react';
import {
	AlertTriangleIcon,
	ArrowRightIcon,
	LayoutDashboardIcon,
	ListChecksIcon,
	RefreshCwIcon,
	ServerIcon,
	TimerIcon,
	WalletIcon
} from 'lucide-react';
import PageHeader from '~/components/page-header';
import LoadingButton from '~/components/loading-button';
import { AdminStat, SectionCard } from '~/components/admin/admin-ui';
import { TaskStatusChip, taskDurationSeconds, taskTypeLabel } from '~/components/admin/task-bits';
import type { Instance } from '~/types/Instance';
import type { Task } from '~/types/Task';
import type { ServerStatus } from '~/types/ServerStatus';
import type { ServerCountdownState } from '~/types/ServerCountdown';
import type { SpotInterruptionState } from '~/types/SpotInterruption';
import type { TaskStats } from '~/utils/requests/task';
import { getActiveInstance, getSpotInterruption } from '~/utils/requests/instance';
import { getInstanceStatus, getServerStatus } from '~/utils/requests/state';
import { getServerCountdown } from '~/utils/requests/server-countdown';
import { getBalance } from '~/utils/requests/bss';
import { getTaskStats, listTasks } from '~/utils/requests/task';
import { useStateSSE } from '~/hooks/useStateSSE';
import { Times } from '~/utils/times';

function formatCountdown(totalSeconds: number) {
	const seconds = Math.max(0, Math.floor(totalSeconds));
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const remainder = seconds % 60;
	return [hours, minutes, remainder]
		.map(value => String(value).padStart(2, '0'))
		.join(':');
}

function instanceStatusText(status: string) {
	switch (status) {
		case 'Running':
			return { text: '运行中', color: 'success' as const };
		case 'Stopped':
			return { text: '已停止', color: 'danger' as const };
		case 'Starting':
			return { text: '启动中', color: 'warning' as const };
		case 'Stopping':
			return { text: '停止中', color: 'warning' as const };
		case 'Pending':
			return { text: '创建中', color: 'warning' as const };
		default:
			return { text: status || '未知', color: 'default' as const };
	}
}

function TaskRow(props: { task: Task; onClick: () => void }) {
	const task = props.task;
	const duration = taskDurationSeconds(task);
	return (
		<button
			type="button"
			onClick={props.onClick}
			className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-surface-secondary"
		>
			<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-secondary text-muted">
				<ListChecksIcon className="size-4" />
			</span>
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2">
					<span className="truncate text-sm font-medium">{taskTypeLabel(task.type)}</span>
					<span className="shrink-0 font-mono text-[11px] text-muted">#{task.ID}</span>
				</div>
				<div className="mt-0.5 truncate text-xs text-muted">
					{task.user?.username ?? '系统'} · {Times.formatFromNow(task.CreatedAt)}
					{duration !== null && ` · ${duration.toFixed(1)}s`}
				</div>
			</div>
			<TaskStatusChip status={task.status} />
			<ArrowRightIcon className="size-4 shrink-0 text-muted" />
		</button>
	);
}

export default function AdminOverviewPage() {
	const navigate = useNavigate();
	const [instance, setInstance] = useState<Instance | null>(null);
	const [instanceStatus, setInstanceStatus] = useState('...');
	const [serverOnline, setServerOnline] = useState(false);
	const [playerCount, setPlayerCount] = useState(0);
	const [countdown, setCountdown] = useState<ServerCountdownState | null>(null);
	const [spot, setSpot] = useState<SpotInterruptionState | null>(null);
	const [balance, setBalance] = useState<number | null>(null);
	const [taskStats, setTaskStats] = useState<TaskStats | null>(null);
	const [runningTasks, setRunningTasks] = useState<Task[]>([]);
	const [recentTasks, setRecentTasks] = useState<Task[]>([]);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);

	const srvSSE = useStateSSE<ServerStatus>(
		'/state/watch/server-status',
		'server_status_snapshot',
		'server_status_update'
	);
	const instSSE = useStateSSE<string>(
		'/state/watch/instance-status',
		'instance_status_snapshot',
		'instance_status_update'
	);

	const refresh = useCallback(async (silent = false) => {
		if (!silent) setRefreshing(true);
		const [
			instanceRes,
			serverRes,
			statusRes,
			countdownRes,
			spotRes,
			balanceRes,
			statsRes,
			runningRes,
			recentRes
		] = await Promise.all([
			getActiveInstance(),
			getServerStatus(),
			getInstanceStatus(),
			getServerCountdown(),
			getSpotInterruption(),
			getBalance(),
			getTaskStats(),
			listTasks({ status: 'running', limit: 5 }),
			listTasks({ limit: 6 })
		]);

		setInstance(instanceRes.error === null ? instanceRes.data : null);
		if (serverRes.error === null) {
			setServerOnline(serverRes.data.Value.online);
			setPlayerCount(serverRes.data.Value.playerCount);
		}
		if (statusRes.error === null) setInstanceStatus(statusRes.data.Value);
		setCountdown(countdownRes.error === null ? countdownRes.data : null);
		if (spotRes.error === null) setSpot(spotRes.data.Value);
		setBalance(balanceRes.error === null ? balanceRes.data : null);
		if (statsRes.error === null) setTaskStats(statsRes.data);
		setRunningTasks(runningRes.error === null ? (runningRes.data.tasks ?? []) : []);
		setRecentTasks(recentRes.error === null ? (recentRes.data.tasks ?? []) : []);
		setLoading(false);
		if (!silent) setRefreshing(false);
	}, []);

	useEffect(() => {
		refresh();
	}, [refresh]);

	useEffect(() => {
		if (!srvSSE.value) return;
		if (srvSSE.value.Error) {
			setServerOnline(false);
			setPlayerCount(0);
		} else {
			setServerOnline(srvSSE.value.Value.online);
			setPlayerCount(srvSSE.value.Value.playerCount);
		}
	}, [srvSSE.value]);

	useEffect(() => {
		if (!instSSE.value) return;
		if (instSSE.value.Error) {
			getActiveInstance().then(result =>
				setInstance(result.error === null ? result.data : null)
			);
		} else {
			setInstanceStatus(instSSE.value.Value);
		}
	}, [instSSE.value]);

	const statusMeta = instanceStatusText(instanceStatus);
	const successRate =
		taskStats && taskStats.total > 0
			? `${Math.round((taskStats.successCount / taskStats.total) * 100)}%`
			: '—';
	const countdownStatus = countdown?.status ?? 'inactive';

	return (
		<>
			<PageHeader
				icon={<LayoutDashboardIcon />}
				title="管理概览"
				info={
					<>
						<p>管理控制台汇总了实例、服务器、关服倒计时与任务队列的当前状态。</p>
						<p>左侧导航可进入实例、任务、用户和更新日志管理页面。</p>
					</>
				}
				actions={
					<LoadingButton
						variant="secondary"
						onPress={() => refresh()}
						isDisabled={refreshing}
						isPending={refreshing}
						leadingIcon={<RefreshCwIcon className="size-4" />}
					>
						刷新
					</LoadingButton>
				}
			/>

			<div className="space-y-5">
				{spot?.active && (
					<div className="flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger-soft-foreground">
						<AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
						<div className="min-w-0">
							<div className="font-medium">抢占式实例即将被回收</div>
							<div className="mt-0.5 text-xs">
								实例 {spot.instanceId} 自 {Times.formatDate(spot.triggeredAt)} 起处于保护状态。
								请前往实例管理页确认并处理。
							</div>
						</div>
						<Button
							size="sm"
							variant="danger"
							className="ms-auto shrink-0"
							onPress={() => navigate('/admin/instances')}
						>
							前往处理
						</Button>
					</div>
				)}

				<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
					<AdminStat
						label="服务器"
						value={loading ? '…' : serverOnline ? '在线' : '离线'}
						hint={serverOnline ? `${playerCount} 名玩家在线` : '当前没有玩家连接'}
						icon={ServerIcon}
						tone={serverOnline ? 'success' : 'default'}
					/>
					<AdminStat
						label="ECS 实例"
						value={loading ? '…' : instance ? statusMeta.text : '无实例'}
						hint={instance ? instance.instanceId : '可以在实例页创建'}
						icon={LayoutDashboardIcon}
						tone={
							!instance
								? 'default'
								: instanceStatus === 'Running'
									? 'success'
									: 'warning'
						}
					/>
					<AdminStat
						label="关服倒计时"
						value={
							loading
								? '…'
								: countdownStatus === 'running'
									? formatCountdown(countdown?.remaining_seconds ?? 0)
									: countdownStatus === 'paused'
										? '已暂停'
										: countdownStatus === 'finalizing'
											? '正在关服'
											: '未启动'
						}
						hint={
							countdown?.enabled
								? `空置 ${Times.formatDuration(countdown.idle_seconds)}`
								: '后端未启用自动归档'
						}
						icon={TimerIcon}
						tone={countdownStatus === 'running' ? 'accent' : 'default'}
					/>
					<AdminStat
						label="账户余额"
						value={
							loading
								? '…'
								: balance === null
									? '—'
									: `¥${balance.toLocaleString('zh-CN', {
											minimumFractionDigits: 2,
											maximumFractionDigits: 2
										})}`
						}
						hint={balance === null ? '无法获取余额' : '阿里云账户可用余额'}
						icon={WalletIcon}
						tone={balance === null ? 'default' : 'success'}
					/>
				</div>

				<div className="grid gap-5 lg:grid-cols-2">
					<SectionCard
						title="实例与服务器"
						description="当前活跃实例的规格与在线状态。"
						actions={
							<Button
								size="sm"
								variant="secondary"
								onPress={() => navigate('/admin/instances')}
							>
								实例管理
								<ArrowRightIcon className="size-4" />
							</Button>
						}
					>
						{loading ? (
							<div className="space-y-2">
								<Skeleton className="h-5 w-3/4 rounded" />
								<Skeleton className="h-5 w-1/2 rounded" />
								<Skeleton className="h-5 w-2/3 rounded" />
							</div>
						) : instance ? (
							<div className="space-y-2 text-sm">
								<div className="flex items-center justify-between gap-3">
									<span className="text-muted">实例 ID</span>
									<span className="font-mono text-xs">{instance.instanceId}</span>
								</div>
								<div className="flex items-center justify-between gap-3">
									<span className="text-muted">规格</span>
									<span>{instance.instanceType || '—'}</span>
								</div>
								<div className="flex items-center justify-between gap-3">
									<span className="text-muted">IP 地址</span>
									<span className="font-mono text-xs">{instance.ip || '—'}</span>
								</div>
								<div className="flex items-center justify-between gap-3">
									<span className="text-muted">状态</span>
									<span className="flex items-center gap-2">
										<Chip size="sm" variant="soft" color={statusMeta.color}>
											{statusMeta.text}
										</Chip>
										<Chip
											size="sm"
											variant="soft"
											color={serverOnline ? 'success' : 'default'}
										>
											{serverOnline ? `在线 · ${playerCount} 人` : '服务器离线'}
										</Chip>
									</span>
								</div>
								<div className="flex items-center justify-between gap-3">
									<span className="text-muted">部署</span>
									<Chip
										size="sm"
										variant="soft"
										color={instance.isDeployed ? 'success' : 'warning'}
									>
										{instance.isDeployed ? '已部署' : '未部署'}
									</Chip>
								</div>
							</div>
						) : (
							<div className="flex min-h-28 flex-col items-center justify-center gap-2 text-center">
								<p className="text-sm text-muted">暂无活跃实例</p>
								<Button
									size="sm"
									variant="secondary"
									onPress={() => navigate('/admin/instances')}
								>
									创建或管理实例
								</Button>
							</div>
						)}
					</SectionCard>

					<SectionCard
						title="任务概览"
						description={
							taskStats
								? `共 ${taskStats.total} 个任务，成功率 ${successRate}`
								: '任务执行统计。'
						}
						actions={
							<Button
								size="sm"
								variant="secondary"
								onPress={() => navigate('/admin/tasks')}
							>
								任务管理
								<ArrowRightIcon className="size-4" />
							</Button>
						}
					>
						{loading ? (
							<div className="space-y-2">
								<Skeleton className="h-5 w-2/3 rounded" />
								<Skeleton className="h-5 w-1/2 rounded" />
							</div>
						) : runningTasks.length > 0 ? (
							<div className="space-y-1">
								<div className="mb-2 flex items-center gap-2 text-xs text-muted">
									<Spinner size="sm" color="accent" aria-label="正在执行任务" />
									正在执行 {runningTasks.length} 个任务
								</div>
								{runningTasks.map(task => (
									<TaskRow
										key={task.ID}
										task={task}
										onClick={() => navigate('/admin/tasks')}
									/>
								))}
							</div>
						) : (
							<div className="flex min-h-28 items-center justify-center text-sm text-muted">
								当前没有正在执行的任务
							</div>
						)}
						{taskStats && (
							<div className="mt-4 grid grid-cols-2 gap-3 border-t border-separator pt-4 text-sm">
								<div>
									<div className="text-xs text-muted">累计运行时长</div>
									<div className="mt-1 font-medium">
										{Times.formatRuntimeHours(taskStats.totalRuntimeSec)}
									</div>
								</div>
								<div>
									<div className="text-xs text-muted">最近完成</div>
									<div className="mt-1 font-medium">
										{taskStats.lastCompletedAt
											? Times.formatFromNow(taskStats.lastCompletedAt)
											: '—'}
									</div>
								</div>
							</div>
						)}
					</SectionCard>
				</div>

				<SectionCard
					title="最近任务"
					description="最近创建的任务记录，点击可前往任务管理页查看输出。"
					actions={
						<Button
							size="sm"
							variant="secondary"
							onPress={() => navigate('/admin/tasks')}
						>
							查看全部
							<ArrowRightIcon className="size-4" />
						</Button>
					}
				>
					{loading ? (
						<div className="space-y-2">
							{Array.from({ length: 4 }, (_, index) => (
								<Skeleton key={index} className="h-12 w-full rounded-xl" />
							))}
						</div>
					) : recentTasks.length === 0 ? (
						<div className="flex min-h-24 items-center justify-center text-sm text-muted">
							暂无任务记录
						</div>
					) : (
						<div className="space-y-1">
							{recentTasks.map(task => (
								<TaskRow
									key={task.ID}
									task={task}
									onClick={() => navigate('/admin/tasks')}
								/>
							))}
						</div>
					)}
				</SectionCard>
			</div>
		</>
	);
}
