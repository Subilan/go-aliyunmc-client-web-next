import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import type { MetaArgs } from 'react-router';
import {
	Alert,
	Avatar,
	Button,
	Card,
	Chip,
	Skeleton,
	toast
} from '@heroui/react';
import {
	AlertTriangleIcon,
	ArrowRightIcon,
	CopyIcon,
	PlayIcon,
	RefreshCwIcon,
	SparklesIcon,
	UsersIcon,
	WifiOffIcon
} from 'lucide-react';
import { Analytics } from 'pixelarticons/react/Analytics.js';
import { MessageText } from 'pixelarticons/react/MessageText.js';
import { Trophy } from 'pixelarticons/react/Trophy.js';
import { UserContext } from '~/contexts/user';
import type { Instance } from '~/types/Instance';
import type { ServerStatus } from '~/types/ServerStatus';
import type { SpotInterruptionState } from '~/types/SpotInterruption';
import type { GameStats, LeaderboardEntry } from '~/utils/requests/game';
import { getActiveInstance, getSpotInterruption, startInstance } from '~/utils/requests/instance';
import { getInstanceStatus, getServerStatus } from '~/utils/requests/state';
import { getPlayerListHistory } from '~/utils/requests/home';
import { triggerTask } from '~/utils/requests/task';
import { getGameStats, getLeaderboard } from '~/utils/requests/game';
import { useStateSSE } from '~/hooks/useStateSSE';
import { useTaskSSE } from '~/hooks/useTaskSSE';
import { Times } from '~/utils/times';
import PlayerCountChart, { type PlayerListChartPoint } from '~/components/player-count-chart';
import LaunchDialog, { type LaunchMode } from '~/components/home/launch-dialog';
import RunningStatusDialog from '~/components/home/running-status-dialog';

export function meta({}: MetaArgs) {
	return [
		{ title: '首页 - Seatide' },
		{ name: 'description', content: 'Seatide 玩家中心：一键启动游戏、查看统计、排行榜与聊天。' }
	];
}

function statusLabel(props: {
	online: boolean;
	launching: boolean;
	instance: Instance | null;
	instanceStatus: string;
}) {
	if (props.online) return { text: '服务器在线', tone: 'success' as const };
	if (props.launching) return { text: '正在启动', tone: 'accent' as const };
	if (!props.instance) return { text: '服务器未启动', tone: 'default' as const };
	if (props.instanceStatus === 'Starting') return { text: '服务器启动中', tone: 'warning' as const };
	if (props.instanceStatus === 'Stopped') return { text: '实例已关闭', tone: 'danger' as const };
	if (props.instanceStatus === 'Running') return { text: '服务器离线', tone: 'default' as const };
	return { text: '状态未知', tone: 'default' as const };
}

const toneDot: Record<string, string> = {
	success: 'bg-success',
	accent: 'bg-accent',
	warning: 'bg-warning',
	danger: 'bg-danger',
	default: 'bg-muted'
};

function MiniStat(props: { label: string; value: string; hint?: string }) {
	return (
		<div className="min-w-0">
			<div className="text-[11px] uppercase tracking-wider text-muted">{props.label}</div>
			<div className="mt-1 truncate text-lg font-semibold tabular-nums">{props.value}</div>
			{props.hint && <div className="text-xs text-muted">{props.hint}</div>}
		</div>
	);
}

function QuickCard(props: {
	to: string;
	icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
	title: string;
	description: string;
	accentClass: string;
	children?: React.ReactNode;
	footer: string;
}) {
	const Icon = props.icon;
	return (
		<Link to={props.to} className="group block h-full">
			<Card className="h-full border border-border/70 bg-surface transition duration-200 group-hover:-translate-y-0.5 group-hover:border-accent/40 group-hover:shadow-lg">
				<Card.Header className="gap-1">
					<span
						className={
							'mb-2 grid size-10 place-items-center rounded-xl ' + props.accentClass
						}
					>
						<Icon className="size-6" shapeRendering="crispEdges" />
					</span>
					<Card.Title className="text-base">{props.title}</Card.Title>
					<Card.Description className="text-sm leading-relaxed">
						{props.description}
					</Card.Description>
				</Card.Header>
				{props.children && <Card.Content>{props.children}</Card.Content>}
				<Card.Footer className="mt-auto">
					<span className="inline-flex items-center gap-1 text-sm font-medium text-accent">
						{props.footer}
						<ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
					</span>
				</Card.Footer>
			</Card>
		</Link>
	);
}

export default function Home() {
	const user = useContext(UserContext);
	const navigate = useNavigate();
	const location = useLocation();
	const isStartShortcut = location.pathname === '/start';

	const [instance, setInstance] = useState<Instance | null>(null);
	const [instanceStatus, setInstanceStatus] = useState('...');
	const [serverOnline, setServerOnline] = useState(false);
	const [playerCount, setPlayerCount] = useState(0);
	const [chartData, setChartData] = useState<PlayerListChartPoint[]>([]);
	const [initialLoading, setInitialLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [ownStats, setOwnStats] = useState<GameStats | null>(null);
	const [ownStatsLoading, setOwnStatsLoading] = useState(false);
	const [topPlayers, setTopPlayers] = useState<LeaderboardEntry[]>([]);
	const [spotSnapshot, setSpotSnapshot] = useState<SpotInterruptionState | null>(null);

	const [launchTaskId, setLaunchTaskId] = useState<number | null>(null);
	const [launchMode, setLaunchMode] = useState<LaunchMode>('oneclick');
	const [launchDialogOpen, setLaunchDialogOpen] = useState(false);
	const [launchTriggering, setLaunchTriggering] = useState(false);
	const [runningDialogOpen, setRunningDialogOpen] = useState(false);

	const launchTask = useTaskSSE(launchTaskId);
	const doneStateRef = useRef<{ id: number | null; done: boolean }>({ id: null, done: false });
	const shortcutHandledRef = useRef(false);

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
	const spotSSE = useStateSSE<SpotInterruptionState>(
		'/state/watch/spot-interruption',
		'spot_interruption_snapshot',
		'spot_interruption_update'
	);

	const refreshAll = useCallback(async (silent = false) => {
		if (!silent) setRefreshing(true);
		const [srvRes, chartRes, instRes, instStatusRes, spotRes] = await Promise.all([
			getServerStatus(),
			getPlayerListHistory(),
			getActiveInstance(),
			getInstanceStatus(),
			getSpotInterruption()
		]);
		if (srvRes.error === null) {
			setServerOnline(srvRes.data!.Value.online);
			setPlayerCount(srvRes.data!.Value.playerCount);
		}
		if (chartRes.error === null) setChartData(chartRes.data!);
		if (instRes.error === null) {
			setInstance(instRes.data);
		} else {
			setInstance(null);
		}
		if (instStatusRes.error === null) setInstanceStatus(instStatusRes.data!.Value);
		if (spotRes.error === null) setSpotSnapshot(spotRes.data!.Value);
		setInitialLoading(false);
		if (!silent) setRefreshing(false);
	}, []);

	useEffect(() => {
		refreshAll();
	}, [refreshAll]);

	useEffect(() => {
		if (!user?.whitelist_uuid) {
			setOwnStats(null);
			return;
		}
		let cancelled = false;
		setOwnStatsLoading(true);
		getGameStats(user.whitelist_uuid).then(res => {
			if (cancelled) return;
			setOwnStats(res.error === null ? res.data : null);
			setOwnStatsLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [user?.whitelist_uuid]);

	useEffect(() => {
		let cancelled = false;
		getLeaderboard('minecraft_playtime').then(res => {
			if (!cancelled && res.error === null) setTopPlayers(res.data!.slice(0, 3));
		});
		return () => {
			cancelled = true;
		};
	}, []);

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
			getActiveInstance().then(res => setInstance(res.error === null ? res.data : null));
		} else {
			setInstanceStatus(instSSE.value.Value);
		}
	}, [instSSE.value]);

	useEffect(() => {
		if (!launchTaskId) return;
		const state = doneStateRef.current;

		// A new task id may still carry the previous task's `done` value for one
		// render (useTaskSSE resets in its own effect). Only react to a transition
		// on the same id after that reset.
		if (state.id !== launchTaskId) {
			doneStateRef.current = { id: launchTaskId, done: launchTask.done };
			return;
		}
		if (!launchTask.done) {
			state.done = false;
			return;
		}
		if (state.done) return;
		state.done = true;

		if (launchTask.error) {
			toast.danger('启动失败：' + launchTask.error);
			refreshAll(true);
			return;
		}

		if (launchMode === 'deploy') {
			toast.info('环境部署完成，正在启动服务器…');
			triggerTask('start_server', {}).then(res => {
				if (res.error !== null || !res.data) {
					toast.danger('启动服务器失败：' + (res.error ?? '未知错误'));
					refreshAll(true);
					return;
				}
				setLaunchMode('start_server');
				setLaunchTaskId(res.data.ID);
				refreshAll(true);
			});
			return;
		}

		toast.success(launchMode === 'oneclick' ? '游戏已就绪，快进入服务器吧' : '服务器已启动');
		refreshAll(true);
	}, [launchTask.done, launchTask.error, launchTaskId, launchMode, refreshAll]);

	useEffect(() => {
		if (!serverOnline || !launchTask.done) return;
		refreshAll(true);
	}, [serverOnline]);

	const launching = launchTaskId !== null && !launchTask.done;

	const derivedMode: LaunchMode = !instance
		? 'oneclick'
		: instanceStatus === 'Stopped'
			? 'start_instance'
			: !instance.isDeployed
				? 'deploy'
				: 'start_server';
	const instanceBusy =
		instanceStatus === 'Starting' ||
		instanceStatus === 'Pending' ||
		instanceStatus === 'Stopping';

	const spotState =
		spotSSE.value && !spotSSE.value.Error ? spotSSE.value.Value : spotSnapshot;
	const status = statusLabel({ online: serverOnline, launching, instance, instanceStatus });
	const address = instance?.ip ?? null;
	const recentPlayers =
		[...chartData].reverse().find(point => point.playerNames.length > 0)?.playerNames.slice(0, 4) ??
		[];

	async function copyAddress() {
		if (!address) return;
		try {
			await navigator.clipboard.writeText(address);
			toast.success('服务器地址已复制到剪贴板');
		} catch {
			toast.danger('复制失败，请手动复制');
		}
	}

	function openLaunchDialog() {
		if (launching) {
			setLaunchDialogOpen(true);
			return;
		}
		setLaunchTaskId(null);
		setLaunchMode(derivedMode);
		setLaunchDialogOpen(true);
	}

	async function handleConfirmLaunch() {
		if (!user?.whitelist_uuid) {
			toast.info('请先在个人资料中绑定游戏账号');
			setLaunchDialogOpen(false);
			navigate('/profile');
			return;
		}

		setLaunchTriggering(true);
		if (launchMode === 'start_instance') {
			const { error } = await startInstance();
			setLaunchTriggering(false);
			if (error) {
				toast.danger(typeof error === 'string' ? error : '开启实例失败');
			} else {
				toast.success('实例开启请求已发送，就绪后请再次点击启动游戏');
			}
			setLaunchDialogOpen(false);
			refreshAll(true);
			return;
		}

		const args =
			launchMode === 'oneclick'
				? { useDefaultVSwitch: true, startWhenCreated: true }
				: {};

		const res = await triggerTask(
			launchMode === 'oneclick' ? 'oneclick_start_game' : launchMode,
			args
		);
		setLaunchTriggering(false);

		if (res.error !== null || !res.data) {
			toast.danger(typeof res.error === 'string' ? res.error : '触发任务失败');
			setLaunchDialogOpen(false);
			refreshAll(true);
			return;
		}

		setLaunchTaskId(res.data.ID);
		setLaunchDialogOpen(true);
		refreshAll(true);
	}

	useEffect(() => {
		if (!isStartShortcut) {
			shortcutHandledRef.current = false;
			return;
		}
		if (initialLoading || shortcutHandledRef.current) return;
		shortcutHandledRef.current = true;

		if (serverOnline) {
			toast.info('服务器已经在线，直接进入游戏即可');
		} else if (!user?.whitelist_uuid) {
			toast.info('你还没有绑定游戏账号，暂时无法启动游戏');
		} else {
			setLaunchTaskId(null);
			setLaunchMode(derivedMode);
			setLaunchDialogOpen(true);
		}
		navigate('/', { replace: true });
	}, [isStartShortcut, initialLoading, serverOnline, user?.whitelist_uuid, derivedMode, navigate]);

	const canLaunch = !!user?.whitelist_uuid;
	const primaryDisabled =
		!launching && !serverOnline && (!canLaunch || instanceBusy);

	return (
		<div className="space-y-6">
			{spotState?.active && (
				<Alert status="danger">
					<Alert.Indicator />
					<Alert.Content>
						<Alert.Title>抢占式实例即将被回收</Alert.Title>
						<Alert.Description>
							服务器已保护性停机以保护存档。自{' '}
							{Times.formatDate(spotState.triggeredAt)} 起进入回收保护期，期间无法启动服务器。
						</Alert.Description>
					</Alert.Content>
				</Alert>
			)}

			<section className="hero-surface relative overflow-hidden rounded-3xl border border-border shadow-sm">
				<div className="hero-grid pointer-events-none absolute inset-0" />
				<div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
					<div>
						<div className="mb-5 flex flex-wrap items-center gap-2">
							<Chip size="sm" variant="soft" color="accent">
								<SparklesIcon className="size-3.5" />
								Seatide Player Hub
							</Chip>
							<span className="flex items-center gap-1.5 rounded-full border border-border bg-surface/70 px-2.5 py-1 text-xs font-medium text-muted backdrop-blur">
								<span className={`size-1.5 rounded-full ${toneDot[status.tone]}`} />
								{status.text}
							</span>
						</div>

						<h1 className="max-w-xl text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl">
							欢迎回来，{user?.username}
						</h1>
						<p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
							服务器全年无休，随时可以召集伙伴。点击下方按钮，我们会自动准备好服务器；
							也可以直接查看你的冒险数据、排行榜和聊天室。
						</p>

						<div className="mt-7 flex flex-wrap items-center gap-2.5">
							{serverOnline ? (
								<>
									<Button size="lg" onPress={copyAddress} isDisabled={!address}>
										<CopyIcon className="size-4" />
										复制服务器地址
									</Button>
									<Button size="lg" variant="secondary" onPress={() => setRunningDialogOpen(true)}>
										<UsersIcon className="size-4" />
										查看运行状态
									</Button>
								</>
							) : (
								<>
									<Button
										size="lg"
										onPress={launching ? () => setLaunchDialogOpen(true) : openLaunchDialog}
										isDisabled={primaryDisabled}
										isPending={launchTriggering}
									>
										{launching ? (
											<span className="flex items-center gap-2">
												<span className="size-2 animate-pulse rounded-full bg-accent-foreground" />
												启动中…
											</span>
										) : (
											<>
												<PlayIcon className="size-4" />
												启动游戏
											</>
										)}
									</Button>
									<Button
										size="lg"
										variant="secondary"
										isDisabled={refreshing}
										onPress={() => refreshAll()}
										aria-label="刷新状态，重新获取服务器与实例状态"
									>
										<RefreshCwIcon className={refreshing ? 'size-4 animate-spin' : 'size-4'} />
										刷新状态
									</Button>
								</>
							)}
						</div>

						{!user?.whitelist_uuid && (
							<div className="mt-5 flex flex-col gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning-soft-foreground sm:flex-row sm:items-center sm:justify-between">
								<div className="flex items-start gap-2">
									<AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
									<span>绑定游戏账号后，才能启动游戏、查看统计和使用聊天室。</span>
								</div>
								<div className="flex shrink-0 gap-2">
									<Button size="sm" variant="secondary" onPress={() => navigate('/profile')}>
										立即绑定
									</Button>
									<Button
										size="sm"
										variant="tertiary"
										onPress={() =>
											window.open(
												'https://v.wjx.cn/vm/m93QvcR.aspx#',
												'_blank',
												'noopener,noreferrer'
											)
										}
									>
										申请白名单
									</Button>
								</div>
							</div>
						)}
					</div>

					<div className="rounded-2xl border border-border/70 bg-surface/80 p-5 shadow-xl backdrop-blur-md">
						<div className="flex items-center justify-between gap-3">
							<div className="flex items-center gap-2">
								<span className={`size-2.5 rounded-full ${toneDot[status.tone]}`} />
								<span className="text-sm font-medium">{status.text}</span>
							</div>
							{serverOnline && (
								<Chip size="sm" color="success" variant="soft">
									{playerCount} 人在线
								</Chip>
							)}
						</div>

						{initialLoading ? (
							<div className="mt-4 space-y-3">
								<Skeleton className="h-8 w-24 rounded-lg" />
								<Skeleton className="h-[150px] rounded-xl" />
							</div>
						) : serverOnline ? (
							<>
								<div className="mt-4 flex items-end gap-1.5">
									<span className="text-4xl font-semibold leading-none tabular-nums">
										{playerCount}
									</span>
									<span className="pb-1 text-sm text-muted">名玩家正在冒险</span>
								</div>
								<div className="mt-3 flex items-center justify-between">
									<span className="text-[11px] uppercase tracking-wider text-muted">
										近期玩家动态
									</span>
									<span className="text-[11px] text-muted">过去 24 小时</span>
								</div>
								<div>
									<PlayerCountChart data={chartData} height={140} />
								</div>
								<div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-surface-secondary/80 px-3.5 py-3">
									<div className="min-w-0">
										<div className="text-[11px] uppercase tracking-wider text-muted">
											服务器地址
										</div>
										<div className="mt-0.5 truncate font-mono text-sm">{address ?? '—'}</div>
									</div>
									<Button
										size="sm"
										variant="tertiary"
										isIconOnly
										aria-label="复制服务器地址"
										onPress={copyAddress}
										isDisabled={!address}
									>
										<CopyIcon className="size-4" />
									</Button>
								</div>
							</>
						) : (
							<div className="mt-4">
								<div className="flex items-start gap-3 rounded-xl bg-surface-secondary/80 p-4">
									<WifiOffIcon className="mt-0.5 size-5 shrink-0 text-muted" />
									<div>
										<div className="text-sm font-medium">服务器当前不在线</div>
										<p className="mt-1 text-xs leading-relaxed text-muted">
											{!instance
												? '还没有活跃实例。点击「启动游戏」，我们会自动创建并部署服务器。'
												: instanceStatus === 'Stopped'
													? '实例当前已关闭。点击「启动游戏」会先开启云服务器实例，就绪后再次点击即可启动游戏。'
													: !instance.isDeployed
														? '实例已存在，但服务端环境尚未部署。点击「启动游戏」会自动部署并启动。'
														: '实例已经就绪，但 Minecraft 服务端尚未运行。点击「启动游戏」即可启动。'}
										</p>
									</div>
								</div>
								{address && (
									<div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-secondary/80 px-3.5 py-3">
										<div className="min-w-0">
											<div className="text-[11px] uppercase tracking-wider text-muted">
												上次分配地址
											</div>
											<div className="mt-0.5 truncate font-mono text-sm">{address}</div>
										</div>
										<Button
											size="sm"
											variant="tertiary"
											isIconOnly
											aria-label="复制服务器地址"
											onPress={copyAddress}
										>
											<CopyIcon className="size-4" />
										</Button>
									</div>
								)}
							</div>
						)}
					</div>
				</div>
			</section>

			<div className="grid gap-4 md:grid-cols-3">
				<QuickCard
					to={user?.whitelist_uuid ? `/stats/${user.whitelist_uuid}` : '/stats'}
					icon={Analytics}
					title="我的统计"
					description="游戏时长、成就、探索距离和更多冒险记录。"
					accentClass="bg-accent-soft text-accent-soft-foreground"
					footer="查看完整统计"
				>
					{ownStatsLoading ? (
						<div className="grid grid-cols-3 gap-3">
							<Skeleton className="h-12 rounded-lg" />
							<Skeleton className="h-12 rounded-lg" />
							<Skeleton className="h-12 rounded-lg" />
						</div>
					) : ownStats ? (
						<div className="grid grid-cols-3 gap-3">
							<MiniStat
								label="游玩"
								value={
									ownStats.playtime > 0
										? `${(ownStats.playtime / 20 / 3600).toFixed(1)}h`
										: '—'
								}
							/>
							<MiniStat
								label="成就"
								value={`${ownStats.advancement_progress.completed}/${ownStats.advancement_progress.total}`}
							/>
							<MiniStat label="连续登录" value={`${ownStats.join_streak} 天`} />
						</div>
					) : (
						<p className="text-sm text-muted">
							{user?.whitelist_uuid ? '暂无统计数据，进入服务器后自动同步。' : '绑定游戏账号后即可查看。'}
						</p>
					)}
				</QuickCard>

				<QuickCard
					to="/leaderboard"
					icon={Trophy}
					title="排行榜"
					description="看看谁是最活跃的冒险家，也把你的名字留在榜单上。"
					accentClass="bg-warning-soft text-warning-soft-foreground"
					footer="查看排行榜"
				>
					{topPlayers.length > 0 ? (
						<div className="space-y-1.5">
							{topPlayers.map((player, i) => (
								<div key={player.uuid} className="flex items-center gap-2 text-sm">
									<span className="w-5 text-xs font-medium text-muted">#{i + 1}</span>
									<Avatar size="sm" className="size-6">
										<Avatar.Image
											alt={player.player_name}
											src={`https://minotar.net/helm/${player.uuid}/48.png`}
										/>
										<Avatar.Fallback className="text-[10px]">
											{player.player_name.slice(0, 2)}
										</Avatar.Fallback>
									</Avatar>
									<span className="min-w-0 flex-1 truncate">{player.player_name}</span>
									<span className="shrink-0 text-xs font-medium tabular-nums">
										{(player.value / (3600 * 20)).toFixed(1)}h
									</span>
								</div>
							))}
						</div>
					) : (
						<p className="text-sm text-muted">游戏时长、成就、探索、挖掘等多项指标</p>
					)}
				</QuickCard>

				<QuickCard
					to="/chat"
					icon={MessageText}
					title="聊天室"
					description="不在游戏里也能和服务器中的伙伴保持联系。"
					accentClass="bg-success-soft text-success-soft-foreground"
					footer="进入聊天"
				>
					<div className="flex items-center gap-2">
						<div className="flex -space-x-2">
							{recentPlayers.length > 0 ? (
								recentPlayers.map(name => (
									<Avatar key={name} size="sm" className="size-7 ring-2 ring-surface">
										<Avatar.Image
											alt={name}
											src={`https://minotar.net/helm/${encodeURIComponent(name)}/48.png`}
										/>
										<Avatar.Fallback className="text-[10px]">
											{name.slice(0, 2).toUpperCase()}
										</Avatar.Fallback>
									</Avatar>
								))
							) : (
								<span className="size-2 rounded-full bg-success" />
							)}
						</div>
						<span className="text-sm text-muted">
							{recentPlayers.length > 0 ? '最近在线' : '与游戏内聊天实时互通'}
						</span>
					</div>
				</QuickCard>
			</div>

			{launchTask.error && !launchDialogOpen && (
				<Alert status="danger">
					<Alert.Indicator />
					<Alert.Content>
						<Alert.Title>上一次启动未完成</Alert.Title>
						<Alert.Description>{launchTask.error}</Alert.Description>
					</Alert.Content>
					<Button size="sm" variant="danger-soft" onPress={() => setLaunchDialogOpen(true)}>
						查看详情
					</Button>
				</Alert>
			)}

			<LaunchDialog
				open={launchDialogOpen}
				onOpenChange={setLaunchDialogOpen}
				mode={launchMode}
				instance={instance}
				hasTask={launchTaskId !== null}
				outputs={launchTask.outputs}
				status={launchTask.status}
				done={launchTask.done}
				error={launchTask.error}
				launching={launchTriggering}
				onConfirm={handleConfirmLaunch}
			/>

			<RunningStatusDialog
				open={runningDialogOpen}
				onOpenChange={setRunningDialogOpen}
				online={serverOnline}
				playerCount={playerCount}
			/>
		</div>
	);
}