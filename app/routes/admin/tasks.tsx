import { useCallback, useEffect, useMemo, useState } from 'react';
import {
	Button,
	Chip,
	Label,
	ListBox,
	Select,
	Spinner,
	Table,
	type SortDescriptor
} from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	CheckCircle2Icon,
	ClockIcon,
	EyeIcon,
	RefreshCwIcon,
	SquareIcon,
	TimerIcon
} from 'lucide-react';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';
import { AdminStat, PaginationBar, SectionCard, TableSkeletonRows } from '~/components/admin/admin-ui';
import {
	TaskStatusChip,
	taskDurationSeconds,
	taskTypeLabel
} from '~/components/admin/task-bits';
import type { Task } from '~/types/Task';
import {
	getTask,
	getTaskStats,
	interruptTask,
	listTasks,
	type TaskStats
} from '~/utils/requests/task';
import { Times } from '~/utils/times';

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
	{ id: 'all', label: '全部状态' },
	{ id: 'running', label: '运行中' },
	{ id: 'created', label: '排队中' },
	{ id: 'success', label: '成功' },
	{ id: 'failed', label: '失败' }
];

function creatorText(task: Task) {
	return task.user?.username ?? (task.by ? `用户 #${task.by}` : '系统');
}

function elapsedSeconds(task: Task, now: number) {
	const started = task.startAt ? new Date(task.startAt).getTime() : new Date(task.CreatedAt).getTime();
	if (Number.isNaN(started)) return null;
	return Math.max(0, (now - started) / 1000);
}

function formatElapsed(seconds: number | null) {
	if (seconds === null) return '—';
	const total = Math.floor(seconds);
	if (total < 60) return `${total}s`;
	const minutes = Math.floor(total / 60);
	const remainder = total % 60;
	if (minutes < 60) return `${minutes}m ${remainder}s`;
	const hours = Math.floor(minutes / 60);
	return `${hours}h ${minutes % 60}m`;
}

export default function AdminTasksPage() {
	const [rows, setRows] = useState<Task[]>([]);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(0);
	const [loading, setLoading] = useState(true);
	const [statusFilter, setStatusFilter] = useState('all');
	const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
		column: 'created_at',
		direction: 'descending'
	});
	const [stats, setStats] = useState<TaskStats | null>(null);
	const [runningTasks, setRunningTasks] = useState<Task[]>([]);
	const [runningLoading, setRunningLoading] = useState(true);
	const [now, setNow] = useState(() => Date.now());
	const [refreshing, setRefreshing] = useState(false);

	const [outputOpen, setOutputOpen] = useState(false);
	const [outputTask, setOutputTask] = useState<Task | null>(null);
	const [outputLoading, setOutputLoading] = useState(false);
	const [outputError, setOutputError] = useState<string | null>(null);

	const [interruptTarget, setInterruptTarget] = useState<Task | null>(null);
	const [interruptLoading, setInterruptLoading] = useState(false);

	const fetchStats = useCallback(async () => {
		const result = await getTaskStats();
		if (result.error === null) setStats(result.data);
	}, []);

	const fetchRunning = useCallback(async () => {
		const result = await listTasks({ status: 'running', limit: 50 });
		if (result.error === null) setRunningTasks(result.data.tasks ?? []);
		setRunningLoading(false);
	}, []);

	const fetchTasks = useCallback(async (silent = false) => {
		if (!silent) setLoading(true);
		const sort = String(sortDescriptor.column);
		const result = await listTasks({
			status: statusFilter === 'all' ? undefined : statusFilter,
			sort: sort === 'created_at' || sort === 'updated_at' ? sort : 'created_at',
			order: sortDescriptor.direction === 'ascending' ? 'asc' : 'desc',
			limit: PAGE_SIZE,
			offset: page * PAGE_SIZE
		});
		if (result.error === null) {
			setRows(result.data.tasks ?? []);
			setTotal(result.data.total);
		} else {
			toast.danger(result.error);
		}
		setLoading(false);
	}, [page, statusFilter, sortDescriptor]);

	useEffect(() => {
		fetchTasks();
	}, [fetchTasks]);

	useEffect(() => {
		fetchStats();
	}, [fetchStats]);

	useEffect(() => {
		fetchRunning();
		const interval = window.setInterval(fetchRunning, 15_000);
		return () => window.clearInterval(interval);
	}, [fetchRunning]);

	useEffect(() => {
		if (runningTasks.length === 0) return;
		const interval = window.setInterval(() => setNow(Date.now()), 1000);
		return () => window.clearInterval(interval);
	}, [runningTasks.length]);

	async function refreshAll(silent = false) {
		if (!silent) setRefreshing(true);
		await Promise.all([fetchTasks(silent), fetchRunning(), fetchStats()]);
		if (!silent) setRefreshing(false);
	}

	function handleSortChange(descriptor: SortDescriptor) {
		setSortDescriptor(descriptor);
		setPage(0);
	}

	async function openOutput(task: Task) {
		setOutputOpen(true);
		setOutputTask(null);
		setOutputError(null);
		setOutputLoading(true);
		const result = await getTask(task.ID);
		setOutputLoading(false);
		if (result.error !== null) setOutputError(result.error);
		else setOutputTask(result.data);
	}

	async function handleInterrupt() {
		if (!interruptTarget) return;
		setInterruptLoading(true);
		const result = await interruptTask(interruptTarget.ID);
		setInterruptLoading(false);
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success('已请求中止任务，任务会在当前步骤结束后退出');
		setInterruptTarget(null);
		refreshAll(true);
	}

	const successRate =
		stats && stats.total > 0
			? `${Math.round((stats.successCount / stats.total) * 100)}%`
			: '—';

	const columns = useMemo(
		() => [
			{ id: 'id', label: 'ID' },
			{ id: 'type', label: '类型' },
			{ id: 'status', label: '状态' },
			{ id: 'created_at', label: '创建时间', sortable: true },
			{ id: 'updated_at', label: '更新时间', sortable: true },
			{ id: 'duration', label: '耗时' },
			{ id: 'by', label: '创建者' },
			{ id: 'actions', label: '操作' }
		],
		[]
	);

	return (
		<>
			<PageHeader
				icon={<ClockIcon />}
				title="任务管理"
				info={
					<>
						<p>
							任务由创建实例、部署、启动、备份、归档等运维操作产生，
							在独立 goroutine 中异步执行，并实时写入输出日志。
						</p>
						<p>正在执行的任务可以请求中止；中止会在当前步骤结束后生效。</p>
					</>
				}
				actions={
					<LoadingButton
						variant="secondary"
						onPress={() => refreshAll()}
						isDisabled={refreshing}
						isPending={refreshing}
						leadingIcon={<RefreshCwIcon className="size-4" />}
					>
						刷新
					</LoadingButton>
				}
			/>

			<div className="space-y-5">
				<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
					<AdminStat
						label="任务总数"
						value={stats ? stats.total : '…'}
						hint="包含所有历史任务"
						icon={ClockIcon}
					/>
					<AdminStat
						label="成功率"
						value={stats ? successRate : '…'}
						hint={stats ? `成功 ${stats.successCount} 个` : undefined}
						icon={CheckCircle2Icon}
						tone="success"
					/>
					<AdminStat
						label="最近完成"
						value={
							stats?.lastCompletedAt
								? Times.formatFromNow(stats.lastCompletedAt)
								: stats
									? '—'
									: '…'
						}
						hint={
							stats?.lastCompletedAt
								? Times.formatDate(stats.lastCompletedAt)
								: undefined
						}
						icon={ClockIcon}
					/>
					<AdminStat
						label="累计运行时长"
						value={stats ? Times.formatRuntimeHours(stats.totalRuntimeSec) : '…'}
						hint="按启动服务器—归档配对估算"
						icon={TimerIcon}
						tone="accent"
					/>
				</div>

				<SectionCard
					title="正在执行"
					description="每 15 秒自动刷新一次，也可以手动刷新。"
					actions={
						<LoadingButton
							size="sm"
							variant="tertiary"
							onPress={fetchRunning}
							isDisabled={runningLoading}
							isPending={runningLoading}
							leadingIcon={<RefreshCwIcon className="size-4" />}
						>
							刷新
						</LoadingButton>
					}
				>
					{runningTasks.length === 0 ? (
						<div className="flex min-h-20 items-center justify-center text-sm text-muted">
							当前没有正在执行的任务
						</div>
					) : (
						<div className="space-y-2">
							{runningTasks.map(task => (
								<div
									key={task.ID}
									className="flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-surface-secondary/60 px-3 py-2.5"
								>
									<span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-soft-foreground">
										<Spinner size="sm" color="current" aria-label="任务执行中" />
									</span>
									<div className="min-w-0 flex-1">
										<div className="flex items-center gap-2">
											<span className="truncate text-sm font-medium">
												{taskTypeLabel(task.type)}
											</span>
											<span className="font-mono text-[11px] text-muted">
												#{task.ID}
											</span>
											<TaskStatusChip status={task.status} />
										</div>
										<div className="mt-0.5 truncate text-xs text-muted">
											{creatorText(task)} · 已运行{' '}
											{formatElapsed(elapsedSeconds(task, now))}
										</div>
									</div>
									<div className="flex shrink-0 items-center gap-1">
										<Button
											size="sm"
											variant="tertiary"
											onPress={() => openOutput(task)}
										>
											<EyeIcon className="size-3.5" />
											输出
										</Button>
										<Button
											size="sm"
											variant="danger-soft"
											onPress={() => setInterruptTarget(task)}
										>
											<SquareIcon className="size-3.5" />
											中止
										</Button>
									</div>
								</div>
							))}
						</div>
					)}
				</SectionCard>

				<SectionCard
					title="任务列表"
					description="按创建时间倒序展示全部任务。"
					actions={
						<Select
							className="w-36"
							value={statusFilter}
							onChange={value => {
								setStatusFilter(String(value));
								setPage(0);
							}}
						>
							<Label>状态筛选</Label>
							<Select.Trigger>
								<Select.Value />
								<Select.Indicator />
							</Select.Trigger>
							<Select.Popover>
								<ListBox>
									{STATUS_OPTIONS.map(option => (
										<ListBox.Item
											key={option.id}
											id={option.id}
											textValue={option.label}
										>
											{option.label}
											<ListBox.ItemIndicator />
										</ListBox.Item>
									))}
								</ListBox>
							</Select.Popover>
						</Select>
					}
					bodyClassName="space-y-4"
				>
					<Table>
						<Table.ScrollContainer>
							<Table.Content
								aria-label="任务列表"
								className="min-w-[820px]"
								sortDescriptor={sortDescriptor}
								onSortChange={handleSortChange}
							>
								<Table.Header>
									<Table.Column isRowHeader id="id">
										ID
									</Table.Column>
									<Table.Column id="type">类型</Table.Column>
									<Table.Column id="status">状态</Table.Column>
									<Table.Column allowsSorting id="created_at">
										{({ sortDirection }) => (
											<Table.SortableColumnHeader sortDirection={sortDirection}>
												创建时间
											</Table.SortableColumnHeader>
										)}
									</Table.Column>
									<Table.Column allowsSorting id="updated_at">
										{({ sortDirection }) => (
											<Table.SortableColumnHeader sortDirection={sortDirection}>
												更新时间
											</Table.SortableColumnHeader>
										)}
									</Table.Column>
									<Table.Column id="duration">耗时</Table.Column>
									<Table.Column id="by">创建者</Table.Column>
									<Table.Column id="actions">操作</Table.Column>
								</Table.Header>
								<Table.Body
									renderEmptyState={() => (
										<EmptyState
											title="暂无任务"
											description="触发部署、启动、备份或归档后，任务会出现在这里。"
											className="border-0 bg-transparent py-8"
										/>
									)}
								>
									{loading ? (
										<TableSkeletonRows columns={columns.length} />
									) : (
										rows.map(task => {
											const duration = taskDurationSeconds(task);
											return (
												<Table.Row key={task.ID} id={task.ID}>
													<Table.Cell>
														<span className="font-mono text-xs">{task.ID}</span>
													</Table.Cell>
													<Table.Cell>
														<span className="text-sm font-medium">
															{taskTypeLabel(task.type)}
														</span>
													</Table.Cell>
													<Table.Cell>
														<TaskStatusChip status={task.status} />
													</Table.Cell>
													<Table.Cell>
														<TimeCell value={task.CreatedAt} />
													</Table.Cell>
													<Table.Cell>
														<TimeCell value={task.UpdatedAt} />
													</Table.Cell>
													<Table.Cell>
														{duration === null ? (
															<span className="text-muted">—</span>
														) : (
															<span className="tabular-nums">
																{duration.toFixed(1)}s
															</span>
														)}
													</Table.Cell>
													<Table.Cell>
														<span className="text-sm">{creatorText(task)}</span>
													</Table.Cell>
													<Table.Cell>
														<div className="flex items-center gap-1">
															<Button
																size="sm"
																variant="ghost"
																onPress={() => openOutput(task)}
															>
																<EyeIcon className="size-3.5" />
																输出
															</Button>
															{task.status === 'running' && (
																<Button
																	size="sm"
																	variant="danger-soft"
																	onPress={() => setInterruptTarget(task)}
																>
																	<SquareIcon className="size-3.5" />
																	中止
																</Button>
															)}
														</div>
													</Table.Cell>
												</Table.Row>
											);
										})
									)}
								</Table.Body>
							</Table.Content>
						</Table.ScrollContainer>
					</Table>

					<PaginationBar
						page={page}
						pageSize={PAGE_SIZE}
						total={total}
						onPageChange={setPage}
					/>
				</SectionCard>
			</div>

			<Dialog
				open={outputOpen}
				onOpenChange={open => {
					if (!open) {
						setOutputOpen(false);
						setOutputTask(null);
						setOutputError(null);
					}
				}}
				title={outputTask ? `任务 #${outputTask.ID} 输出` : '任务输出'}
				description={
					outputTask
						? `${taskTypeLabel(outputTask.type)} · ${creatorText(outputTask)}`
						: undefined
				}
				size="xl"
				footer={
					<Button variant="secondary" onPress={() => setOutputOpen(false)}>
						关闭
					</Button>
				}
			>
				{outputLoading ? (
					<div className="flex min-h-32 items-center justify-center">
						<Spinner size="md" color="current" className="text-muted" aria-label="加载中" />
					</div>
				) : outputError ? (
					<pre className="whitespace-pre-wrap break-all text-sm text-danger">
						{outputError}
					</pre>
				) : outputTask ? (
					<div className="space-y-3">
						<div className="flex flex-wrap items-center gap-2">
							<TaskStatusChip status={outputTask.status} />
							<span className="text-xs text-muted">
								创建于 {Times.formatDate(outputTask.CreatedAt)}
							</span>
						</div>
						{outputTask.error && (
							<pre className="max-h-40 overflow-y-auto whitespace-pre-wrap break-all rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger-soft-foreground">
								{outputTask.error}
							</pre>
						)}
						<div className="max-h-[50vh] overflow-y-auto rounded-xl border border-border bg-surface-secondary">
							<div className="px-4 py-3">
								{outputTask.output ? (
									<pre className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed">
										{outputTask.output}
									</pre>
								) : (
									<span className="font-mono text-xs text-muted">暂无输出</span>
								)}
							</div>
						</div>
					</div>
				) : null}
			</Dialog>

			<Dialog
				open={interruptTarget !== null}
				onOpenChange={open => {
					if (!open && !interruptLoading) setInterruptTarget(null);
				}}
				title="中止任务"
				description={
					interruptTarget
						? `确定要中止任务 #${interruptTarget.ID}（${taskTypeLabel(
								interruptTarget.type
							)}）吗？中止请求会在当前步骤结束后生效。`
						: undefined
				}
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setInterruptTarget(null)}
							isDisabled={interruptLoading}
						>
							取消
						</Button>
						<LoadingButton
							variant="danger"
							onPress={handleInterrupt}
							isPending={interruptLoading}
						>
							中止任务
						</LoadingButton>
					</>
				}
			/>
		</>
	);
}

function TimeCell(props: { value?: string | null }) {
	if (!props.value) return <span className="text-muted">—</span>;
	return (
		<span title={Times.formatDate(props.value)} className="text-sm">
			{Times.formatFromNow(props.value)}
		</span>
	);
}
