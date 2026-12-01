import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
	Alert,
	Button,
	Chip,
	Input,
	Label,
	TextField
} from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	AlertTriangleIcon,
	ArchiveIcon,
	CopyIcon,
	DatabaseBackupIcon,
	Loader2Icon,
	PlayIcon,
	PowerIcon,
	RefreshCwIcon,
	ServerIcon,
	ShieldAlertIcon,
	StopCircleIcon,
	TimerIcon,
	Trash2Icon,
	UploadCloudIcon
} from 'lucide-react';
import PageHeader from '~/components/page-header';
import Dialog from '~/components/dialog';
import { AdminStat, SectionCard } from '~/components/admin/admin-ui';
import TaskProgressDialog from '~/components/admin/task-progress-dialog';
import { taskTypeLabel } from '~/components/admin/task-bits';
import { PermissionsContext } from '~/contexts/permissions';
import { UserContext } from '~/contexts/user';
import type { Instance } from '~/types/Instance';
import type { EcsCandidate } from '~/types/EcsCandidate';
import type { ServerStatus } from '~/types/ServerStatus';
import type { SpotInterruptionState } from '~/types/SpotInterruption';
import type { ServerCountdownState } from '~/types/ServerCountdown';
import { useStateSSE } from '~/hooks/useStateSSE';
import {
	clearSpotInterruption,
	deleteActiveInstance,
	getActiveInstance,
	getCandidates,
	getSpotInterruption,
	startInstance
} from '~/utils/requests/instance';
import { getInstanceStatus, getServerStatus } from '~/utils/requests/state';
import { triggerTask } from '~/utils/requests/task';
import { stopServer } from '~/utils/requests/server';
import {
	getServerCountdown,
	pauseServerCountdown,
	resetServerCountdown,
	resumeServerCountdown,
	setServerCountdown
} from '~/utils/requests/server-countdown';
import { Times } from '~/utils/times';

const COUNTDOWN_SYNC_MS = 30_000;

const TASK_TITLES: Record<string, string> = {
	create_instance: '创建实例',
	deploy: '部署环境',
	start_server: '启动服务器',
	backup: '备份服务器',
	archive: '归档服务器'
};

function formatCountdown(totalSeconds: number) {
	const seconds = Math.max(0, Math.floor(totalSeconds));
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const remainder = seconds % 60;
	return [hours, minutes, remainder]
		.map(value => String(value).padStart(2, '0'))
		.join(':');
}

function InfoRow(props: { label: string; children: ReactNode }) {
	return (
		<div className="flex items-start justify-between gap-4 py-1.5">
			<span className="shrink-0 text-sm text-muted">{props.label}</span>
			<span className="min-w-0 text-right text-sm font-medium">{props.children}</span>
		</div>
	);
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

interface ConfirmState {
	title: string;
	description: ReactNode;
	confirmText: string;
	danger?: boolean;
	run: () => Promise<void>;
}

export default function AdminInstancesPage() {
	const user = useContext(UserContext);
	const permissions = useContext(PermissionsContext);

	const [instance, setInstance] = useState<Instance | null>(null);
	const [instanceStatus, setInstanceStatus] = useState('...');
	const [serverOnline, setServerOnline] = useState(false);
	const [playerCount, setPlayerCount] = useState(0);
	const [countdown, setCountdown] = useState<ServerCountdownState | null>(null);
	const [displaySeconds, setDisplaySeconds] = useState(0);
	const [spot, setSpot] = useState<SpotInterruptionState | null>(null);
	const [candidates, setCandidates] = useState<EcsCandidate[] | null>(null);
	const [initialLoading, setInitialLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [action, setAction] = useState<string | null>(null);
	const [countdownAction, setCountdownAction] = useState<string | null>(null);

	const [taskId, setTaskId] = useState<number | null>(null);
	const [taskTitle, setTaskTitle] = useState('任务进度');
	const [taskOpen, setTaskOpen] = useState(false);

	const [confirm, setConfirm] = useState<ConfirmState | null>(null);
	const [confirmLoading, setConfirmLoading] = useState(false);
	const [countdownDialogOpen, setCountdownDialogOpen] = useState(false);
	const [countdownInput, setCountdownInput] = useState('1800');

	const actionInFlight = useRef(false);
	const zeroRefreshRef = useRef(false);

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

	const applyCountdown = useCallback((state: ServerCountdownState) => {
		setCountdown(state);
		setDisplaySeconds(state.remaining_seconds);
	}, []);

	const refreshCountdown = useCallback(async () => {
		const result = await getServerCountdown();
		if (result.error === null) applyCountdown(result.data);
	}, [applyCountdown]);

	const refreshAll = useCallback(async (silent = false) => {
		if (!silent) setRefreshing(true);
		const [instanceRes, serverRes, statusRes, countdownRes, spotRes, candidatesRes] =
			await Promise.all([
				getActiveInstance(),
				getServerStatus(),
				getInstanceStatus(),
				getServerCountdown(),
				getSpotInterruption(),
				getCandidates()
			]);

		setInstance(instanceRes.error === null ? instanceRes.data : null);
		if (serverRes.error === null) {
			setServerOnline(serverRes.data.Value.online);
			setPlayerCount(serverRes.data.Value.playerCount);
		}
		if (statusRes.error === null) setInstanceStatus(statusRes.data.Value);
		if (countdownRes.error === null) applyCountdown(countdownRes.data);
		if (spotRes.error === null) setSpot(spotRes.data.Value);
		setCandidates(candidatesRes.error === null ? (candidatesRes.data ?? []) : []);

		setInitialLoading(false);
		if (!silent) setRefreshing(false);
	}, [applyCountdown]);

	useEffect(() => {
		refreshAll();
	}, [refreshAll]);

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

	// 倒计时在本地逐秒递减，同时定期与后端同步，避免长时间停留页面后出现偏差。
	useEffect(() => {
		if (countdown?.status !== 'running') return;
		const interval = window.setInterval(() => {
			setDisplaySeconds(previous => Math.max(0, previous - 1));
		}, 1000);
		return () => window.clearInterval(interval);
	}, [countdown?.status]);

	useEffect(() => {
		if (displaySeconds > 0) {
			zeroRefreshRef.current = false;
			return;
		}
		if (countdown?.status !== 'running' || zeroRefreshRef.current) return;
		zeroRefreshRef.current = true;
		const timeout = window.setTimeout(refreshCountdown, 1500);
		return () => window.clearTimeout(timeout);
	}, [countdown?.status, displaySeconds, refreshCountdown]);

	useEffect(() => {
		const sync = () => {
			if (document.visibilityState === 'visible') refreshCountdown();
		};
		const interval = window.setInterval(sync, COUNTDOWN_SYNC_MS);
		document.addEventListener('visibilitychange', sync);
		return () => {
			window.clearInterval(interval);
			document.removeEventListener('visibilitychange', sync);
		};
	}, [refreshCountdown]);

	const canTrigger = permissions?.can_trigger_task ?? true;
	const canDeleteInstance = permissions?.can_delete_instance ?? true;
	const canRunBackup = permissions?.can_run_backup ?? true;
	const canRunArchive = permissions?.can_run_archive ?? true;
	const canManageCountdown = permissions?.can_manage_server_countdown ?? true;
	// /task/trigger 后端要求用户绑定白名单；没有绑定时相关按钮会被拒绝。
	const canTriggerTasks = canTrigger && !!user?.whitelist_uuid;

	async function runTask(type: string) {
		if (actionInFlight.current) return;
		actionInFlight.current = true;
		setAction(type);
		try {
			const args =
				type === 'create_instance'
					? { useDefaultVSwitch: true, startWhenCreated: true }
					: {};
			const result = await triggerTask(type, args);
			if (result.error !== null || !result.data) {
				toast.danger(result.error ?? '触发任务失败');
				return;
			}
			setTaskId(result.data.ID);
			setTaskTitle(TASK_TITLES[type] ?? taskTypeLabel(type));
			setTaskOpen(true);
		} catch {
			toast.danger('触发任务失败，请检查网络后重试');
		} finally {
			actionInFlight.current = false;
			setAction(null);
			refreshAll(true);
		}
	}

	async function handleStartInstance() {
		if (actionInFlight.current) return;
		actionInFlight.current = true;
		setAction('start_instance');
		try {
			const result = await startInstance();
			if (result.error !== null) toast.danger(result.error);
			else toast.success('实例开启请求已发送，请稍候刷新状态');
		} catch {
			toast.danger('开启实例失败，请检查网络后重试');
		} finally {
			actionInFlight.current = false;
			setAction(null);
			refreshAll(true);
		}
	}

	async function handleStopServer() {
		const result = await stopServer();
		if (result.error !== null) toast.danger(result.error);
		else toast.success('服务器关闭指令已发送');
		refreshAll(true);
	}

	async function handleDeleteInstance() {
		const result = await deleteActiveInstance();
		if (result.error !== null) toast.danger(result.error);
		else toast.success('实例已删除');
		refreshAll(true);
	}

	async function handleClearSpot() {
		const result = await clearSpotInterruption();
		if (result.error !== null) toast.danger(result.error);
		else toast.success('回收保护状态已解除');
		refreshAll(true);
	}

	async function runCountdownAction(
		name: 'pause' | 'resume' | 'reset',
		request: () => ReturnType<typeof pauseServerCountdown>,
		successMessage: string
	) {
		if (countdownAction !== null) return;
		setCountdownAction(name);
		try {
			const result = await request();
			if (result.error !== null) {
				toast.danger(result.error);
				return;
			}
			applyCountdown(result.data);
			toast.success(successMessage);
		} catch {
			toast.danger('操作失败，请检查网络后重试');
		} finally {
			setCountdownAction(null);
		}
	}

	async function handleSetCountdown() {
		const seconds = Number(countdownInput);
		if (!Number.isFinite(seconds) || seconds <= 0) {
			toast.danger('请输入大于 0 的秒数');
			return;
		}
		setCountdownAction('set');
		try {
			const result = await setServerCountdown(Math.floor(seconds));
			if (result.error !== null) {
				toast.danger(result.error);
				return;
			}
			applyCountdown(result.data);
			setCountdownDialogOpen(false);
			toast.success('关服倒计时已设置');
		} catch {
			toast.danger('设置倒计时失败，请检查网络后重试');
		} finally {
			setCountdownAction(null);
		}
	}

	async function handleConfirm() {
		if (!confirm) return;
		setConfirmLoading(true);
		try {
			await confirm.run();
		} finally {
			setConfirmLoading(false);
			setConfirm(null);
		}
	}

	async function copyIp() {
		if (!instance?.ip) return;
		try {
			await navigator.clipboard.writeText(instance.ip);
			toast.success('IP 地址已复制');
		} catch {
			toast.danger('复制失败，请手动复制');
		}
	}

	const statusMeta = instanceStatusText(instanceStatus);
	const instanceReady = !!instance?.isDeployed && instanceStatus === 'Running';
	const countdownStatus = countdown?.status ?? 'inactive';
	const canControlCountdown =
		canManageCountdown &&
		countdown !== null &&
		countdown.enabled &&
		countdown.has_active_instance &&
		countdownStatus !== 'finalizing' &&
		playerCount === 0;
	const countdownConfigured = countdown?.configured_seconds ?? 0;

	return (
		<>
			<PageHeader
				icon={<ServerIcon />}
				title="实例管理"
				info={
					<>
						<p>
							这里可以查看当前 ECS 实例、Minecraft 服务器与关服倒计时的实时状态，
							并执行创建、部署、启停、备份、归档和释放等运维操作。
						</p>
						<p>
							部署、启动、备份、归档等任务会进入任务队列，任务完成后可在「任务」页查看完整输出。
						</p>
					</>
				}
				actions={
					<Button
						variant="secondary"
						onPress={() => refreshAll()}
						isDisabled={refreshing}
					>
						<RefreshCwIcon className={refreshing ? 'size-4 animate-spin' : 'size-4'} />
						刷新
					</Button>
				}
			/>

			<div className="space-y-5">
				{spot?.active && (
					<Alert status="danger">
						<Alert.Indicator />
						<Alert.Content>
							<Alert.Title>抢占式实例即将被回收</Alert.Title>
							<Alert.Description>
								服务器已进入保护状态。自 {Times.formatDate(spot.triggeredAt)} 起，
								实例 {spot.instanceId} 可能被云厂商回收。确认风险已解除后可手动解除保护。
							</Alert.Description>
						</Alert.Content>
						<Button
							size="sm"
							variant="danger"
							onPress={() => {
								setConfirm({
									title: '解除回收保护',
									description: '确认云厂商的回收风险已经解除？解除后系统会恢复正常的自动回收处理。',
									confirmText: '解除保护',
									run: handleClearSpot
								});
							}}
						>
							解除保护
						</Button>
					</Alert>
				)}

				{!user?.whitelist_uuid && (
					<Alert status="warning">
						<Alert.Indicator />
						<Alert.Content>
							<Alert.Title>当前账号未绑定游戏账号</Alert.Title>
							<Alert.Description>
								后端要求触发任务（创建实例、部署、启动、备份、归档）的账号必须绑定白名单。
								请先在个人资料中完成绑定，否则这些操作会返回 403。
							</Alert.Description>
						</Alert.Content>
					</Alert>
				)}

				<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
					<AdminStat
						label="ECS 实例"
						value={
							initialLoading ? '…' : instance ? statusMeta.text : '无活跃实例'
						}
						hint={instance ? instance.instanceId : '可从玩家端一键创建'}
						icon={ServerIcon}
						tone={
							!instance
								? 'default'
								: instanceStatus === 'Running'
									? 'success'
									: 'warning'
						}
					/>
					<AdminStat
						label="Minecraft 服务器"
						value={initialLoading ? '…' : serverOnline ? '在线' : '离线'}
						hint={serverOnline ? `${playerCount} 名玩家在线` : '未检测到服务器在线'}
						icon={PlayIcon}
						tone={serverOnline ? 'success' : 'default'}
					/>
					<AdminStat
						label="关服倒计时"
						value={
							initialLoading
								? '…'
								: countdownStatus === 'running'
									? formatCountdown(displaySeconds)
									: countdownStatus === 'paused'
										? '已暂停'
										: countdownStatus === 'finalizing'
											? '正在关服'
											: '未启动'
						}
						hint={
							countdown?.enabled
								? `默认 ${Times.formatDuration(countdownConfigured)}`
								: '后端未启用自动归档'
						}
						icon={TimerIcon}
						tone={countdownStatus === 'running' ? 'accent' : 'default'}
					/>
					<AdminStat
						label="部署状态"
						value={initialLoading ? '…' : instance?.isDeployed ? '已部署' : '未部署'}
						hint={instance?.isDeployed ? '可直接启动服务器' : '需要先执行部署任务'}
						icon={UploadCloudIcon}
						tone={instance?.isDeployed ? 'success' : 'warning'}
					/>
				</div>

				<div className="grid gap-5 lg:grid-cols-3">
					<SectionCard
						className="lg:col-span-2"
						title="当前实例"
						description={
							instance
								? '实例生命周期操作会立即生效，请确认当前没有玩家在线。'
								: '当前没有活跃实例。'
						}
						actions={
							instance && (
								<>
									{!instance.isDeployed && (
										<Button
											size="sm"
											variant="secondary"
											onPress={() => runTask('deploy')}
											isDisabled={
												!canTriggerTasks ||
												action !== null ||
												instanceStatus !== 'Running'
											}
											isPending={action === 'deploy'}
										>
											<UploadCloudIcon className="size-4" />
											部署环境
										</Button>
									)}
									{instanceStatus === 'Stopped' && (
										<Button
											size="sm"
											onPress={handleStartInstance}
											isDisabled={action !== null}
											isPending={action === 'start_instance'}
										>
											<PowerIcon className="size-4" />
											开启实例
										</Button>
									)}
									{instanceReady && !serverOnline && (
										<Button
											size="sm"
											onPress={() => runTask('start_server')}
											isDisabled={!canTriggerTasks || action !== null}
											isPending={action === 'start_server'}
										>
											<PlayIcon className="size-4" />
											启动服务器
										</Button>
									)}
									{serverOnline && (
										<Button
											size="sm"
											variant="danger-soft"
											onPress={() =>
												setConfirm({
													title: '关闭服务器',
													description:
														'将通过 RCON 向 Minecraft 服务器发送 stop 指令，在线玩家会被断开。确定继续吗？',
													confirmText: '关闭服务器',
													danger: true,
													run: handleStopServer
												})
											}
											isDisabled={action !== null}
										>
											<StopCircleIcon className="size-4" />
											关闭服务器
										</Button>
									)}
								</>
							)
						}
					>
						{initialLoading ? (
							<div className="flex min-h-40 items-center justify-center">
								<Loader2Icon className="size-6 animate-spin text-muted" />
							</div>
						) : instance ? (
							<div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
								<div>
									<InfoRow label="实例 ID">
										<span className="font-mono text-xs">{instance.instanceId}</span>
									</InfoRow>
									<InfoRow label="实例规格">{instance.instanceType || '—'}</InfoRow>
									<InfoRow label="地域 / 可用区">
										{instance.regionId} / {instance.zoneId}
									</InfoRow>
									<InfoRow label="交换机">
										<span className="font-mono text-xs">{instance.vSwitchId || '—'}</span>
									</InfoRow>
								</div>
								<div>
									<InfoRow label="公网 IP">
										{instance.ip ? (
											<span className="inline-flex items-center gap-1.5 font-mono text-xs">
												{instance.ip}
												<Button
													isIconOnly
													size="sm"
													variant="ghost"
													aria-label="复制 IP"
													onPress={copyIp}
												>
													<CopyIcon className="size-3.5" />
												</Button>
											</span>
										) : (
											'—'
										)}
									</InfoRow>
									<InfoRow label="ECS 状态">
										<Chip size="sm" variant="soft" color={statusMeta.color}>
											{statusMeta.text}
										</Chip>
									</InfoRow>
									<InfoRow label="部署状态">
										<Chip
											size="sm"
											variant="soft"
											color={instance.isDeployed ? 'success' : 'warning'}
										>
											{instance.isDeployed ? '已部署' : '未部署'}
										</Chip>
									</InfoRow>
									<InfoRow label="服务器状态">
										<Chip
											size="sm"
											variant="soft"
											color={serverOnline ? 'success' : 'default'}
										>
											{serverOnline ? `在线 · ${playerCount} 人` : '离线'}
										</Chip>
									</InfoRow>
								</div>
							</div>
						) : (
							<div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
								<p className="text-sm text-muted">
									当前没有活跃实例。创建实例会自动选择最优规格并申请公网 IP。
								</p>
								<Button
									onPress={() => runTask('create_instance')}
									isDisabled={!canTriggerTasks || action !== null}
									isPending={action === 'create_instance'}
								>
									<ServerIcon className="size-4" />
									创建实例
								</Button>
							</div>
						)}
					</SectionCard>

					<SectionCard
						title="关服倒计时"
						description="服务器空置到设定时间后自动备份并释放实例。设置与重置要求服务器在线且无玩家。"
					>
						<div className="flex flex-col gap-4">
							<div className="flex items-end justify-between gap-3">
								<div>
									<div className="font-mono text-3xl font-semibold tabular-nums tracking-tight">
										{countdownStatus === 'running' || countdownStatus === 'paused'
											? formatCountdown(displaySeconds)
											: '--:--:--'}
									</div>
									<div className="mt-1 text-xs text-muted">
										{countdown?.enabled
											? countdownStatus === 'paused'
												? '已暂停'
												: playerCount > 0
													? '有玩家在线'
													: countdown?.has_active_instance
														? '等待空置触发'
														: '暂无活跃实例'
											: '后端未启用'}
									</div>
								</div>
								<Chip
									size="sm"
									variant="soft"
									color={
										countdownStatus === 'running'
											? 'accent'
											: countdownStatus === 'paused'
												? 'warning'
												: countdownStatus === 'finalizing'
													? 'danger'
													: 'default'
									}
								>
									{countdownStatus === 'running'
										? '运行中'
										: countdownStatus === 'paused'
											? '已暂停'
											: countdownStatus === 'finalizing'
												? '正在关服'
												: '未启动'}
								</Chip>
							</div>

							<div className="text-xs text-muted">
								已空置 {Times.formatDuration(countdown?.idle_seconds ?? 0)} · 默认时长{' '}
								{Times.formatDuration(countdownConfigured)}
							</div>

							<div className="flex flex-wrap gap-2">
								<Button
									size="sm"
									variant="secondary"
									onPress={() =>
										setCountdownDialogOpen(true)
									}
									isDisabled={!canControlCountdown}
								>
									设置倒计时
								</Button>
								<Button
									size="sm"
									variant="tertiary"
									onPress={() =>
										runCountdownAction(
											'reset',
											resetServerCountdown,
											'倒计时已重置'
										)
									}
									isDisabled={!canControlCountdown}
									isPending={countdownAction === 'reset'}
								>
									重置
								</Button>
								{countdownStatus === 'paused' ? (
									<Button
										size="sm"
										variant="tertiary"
										onPress={() =>
											runCountdownAction(
												'resume',
												resumeServerCountdown,
												'倒计时已继续'
											)
										}
										isDisabled={!canControlCountdown}
										isPending={countdownAction === 'resume'}
									>
										继续
									</Button>
								) : (
									<Button
										size="sm"
										variant="tertiary"
										onPress={() =>
											runCountdownAction(
												'pause',
												pauseServerCountdown,
												'倒计时已暂停'
											)
										}
										isDisabled={
											!canManageCountdown ||
											countdownStatus !== 'running'
										}
										isPending={countdownAction === 'pause'}
									>
										暂停
									</Button>
								)}
							</div>
							{playerCount > 0 && (
								<p className="text-xs text-warning">
									有玩家在线时无法开始或重置倒计时；暂停仍然可用。
								</p>
							)}
						</div>
					</SectionCard>
				</div>

				<SectionCard
					title="维护操作"
					description="这些操作会创建异步任务，可在「任务」页查看进度与输出。"
				>
					<div className="flex flex-wrap gap-2">
						<Button
							variant="secondary"
							onPress={() => runTask('backup')}
							isDisabled={
								!canRunBackup ||
								!canTriggerTasks ||
								!serverOnline ||
								action !== null
							}
							isPending={action === 'backup'}
						>
							<DatabaseBackupIcon className="size-4" />
							立即备份
						</Button>
						<Button
							variant="secondary"
							onPress={() => runTask('archive')}
							isDisabled={
								!canRunArchive ||
								!canTriggerTasks ||
								!instanceReady ||
								action !== null
							}
							isPending={action === 'archive'}
						>
							<ArchiveIcon className="size-4" />
							执行归档
						</Button>
						<Button
							variant="danger"
							onPress={() =>
								setConfirm({
									title: '删除实例',
									description:
										'将强制停止并释放当前 ECS 实例，此操作不可撤销。请确认已备份或归档需要的存档。',
									confirmText: '删除实例',
									danger: true,
									run: handleDeleteInstance
								})
							}
							isDisabled={!canDeleteInstance || !instance || action !== null}
						>
							<Trash2Icon className="size-4" />
							删除实例
						</Button>
					</div>
					{!serverOnline && (
						<p className="mt-3 text-xs text-muted">
							备份要求服务器在线；归档要求实例已部署并处于运行状态。
						</p>
					)}
				</SectionCard>

				<SectionCard
					title="可用实例规格"
					description="按价格排序的候选规格，创建实例时默认使用最优规格。"
				>
					{candidates === null ? (
						<div className="flex min-h-24 items-center justify-center">
							<Loader2Icon className="size-5 animate-spin text-muted" />
						</div>
					) : candidates.length === 0 ? (
						<p className="py-6 text-center text-sm text-muted">暂无可用实例规格</p>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full min-w-[520px] text-sm">
								<thead>
									<tr className="border-b border-separator text-left text-xs text-muted">
										<th className="py-2 pe-3 font-medium">规格</th>
										<th className="py-2 pe-3 text-right font-medium">vCPU</th>
										<th className="py-2 pe-3 text-right font-medium">内存</th>
										<th className="py-2 pe-3 font-medium">可用区</th>
										<th className="py-2 text-right font-medium">价格</th>
									</tr>
								</thead>
								<tbody>
									{candidates.slice(0, 8).map((candidate, index) => (
										<tr
											key={`${candidate.instanceType}-${candidate.zoneId}`}
											className="border-b border-separator/60 last:border-0"
										>
											<td className="py-2.5 pe-3">
												<span className="font-mono text-xs font-medium">
													{candidate.instanceType}
												</span>
												{index === 0 && (
													<Chip
														size="sm"
														variant="soft"
														color="success"
														className="ms-2"
													>
														最优
													</Chip>
												)}
											</td>
											<td className="py-2.5 pe-3 text-right tabular-nums">
												{candidate.cpuCoreCount}
											</td>
											<td className="py-2.5 pe-3 text-right tabular-nums">
												{candidate.memory} GiB
											</td>
											<td className="py-2.5 pe-3 text-xs">{candidate.zoneId}</td>
											<td className="py-2.5 text-right tabular-nums">
												¥{candidate.tradePrice.toFixed(2)}
												<span className="text-muted">/时</span>
											</td>
										</tr>
									))}
								</tbody>
							</table>
							{candidates.length > 8 && (
								<p className="mt-2 text-xs text-muted">
									仅显示前 8 条，共 {candidates.length} 条候选规格。
								</p>
							)}
						</div>
					)}
				</SectionCard>
			</div>

			<TaskProgressDialog
				open={taskOpen}
				onOpenChange={setTaskOpen}
				taskId={taskId}
				title={taskTitle}
				onFinished={error => {
					refreshAll(true);
					if (error) toast.danger(`${taskTitle}失败：${error}`);
					else toast.success(`${taskTitle}已完成`);
				}}
			/>

			<Dialog
				open={countdownDialogOpen}
				onOpenChange={open => {
					if (!open) setCountdownDialogOpen(false);
				}}
				title="设置关服倒计时"
				description="倒计时结束后系统会自动备份并释放实例。"
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setCountdownDialogOpen(false)}
							isDisabled={countdownAction === 'set'}
						>
							取消
						</Button>
						<Button
							onPress={handleSetCountdown}
							isPending={countdownAction === 'set'}
						>
							开始倒计时
						</Button>
					</>
				}
			>
				<div className="space-y-4">
					<div className="flex flex-wrap gap-2">
						{[
							{ label: '15 分钟', seconds: 900 },
							{ label: '30 分钟', seconds: 1800 },
							{ label: '1 小时', seconds: 3600 },
							{ label: '2 小时', seconds: 7200 }
						].map(preset => (
							<Button
								key={preset.seconds}
								size="sm"
								variant={
									Number(countdownInput) === preset.seconds ? 'secondary' : 'tertiary'
								}
								onPress={() => setCountdownInput(String(preset.seconds))}
							>
								{preset.label}
							</Button>
						))}
					</div>
					<TextField fullWidth>
						<Label>剩余秒数</Label>
						<Input
							type="number"
							min={1}
							value={countdownInput}
							onChange={event => setCountdownInput(event.target.value)}
						/>
					</TextField>
					<p className="text-xs text-muted">
						{Times.formatDuration(Number(countdownInput) || 0)} · 当前默认时长{' '}
						{Times.formatDuration(countdownConfigured)}
					</p>
				</div>
			</Dialog>

			<Dialog
				open={confirm !== null}
				onOpenChange={open => {
					if (!open && !confirmLoading) setConfirm(null);
				}}
				title={confirm?.title}
				description={confirm?.description}
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setConfirm(null)}
							isDisabled={confirmLoading}
						>
							取消
						</Button>
						<Button
							variant={confirm?.danger ? 'danger' : undefined}
							onPress={handleConfirm}
							isPending={confirmLoading}
						>
							{confirm?.confirmText}
						</Button>
					</>
				}
			/>
		</>
	);
}
