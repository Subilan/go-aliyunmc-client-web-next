import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import type { MetaArgs } from 'react-router';
import {
	Alert,
	Avatar,
	Button,
	Card,
	Skeleton
} from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	ArrowRightIcon,
	CopyIcon,
	PlayIcon
} from 'lucide-react';
import { Analytics } from 'pixelarticons/react/Analytics.js';
import { Megaphone } from 'pixelarticons/react/Megaphone.js';
import { Trophy } from 'pixelarticons/react/Trophy.js';
import { UserContext } from '~/contexts/user';
import type { Instance } from '~/types/Instance';
import type { ServerStatus } from '~/types/ServerStatus';
import type { SpotInterruptionState } from '~/types/SpotInterruption';
import type { GameStats, LeaderboardEntry } from '~/utils/requests/game';
import { getActiveInstance, getSpotInterruption, startInstance } from '~/utils/requests/instance';
import { getInstanceStatus, getServerStatus } from '~/utils/requests/state';
import { getPlayerCountRealtimeHistory } from '~/utils/requests/home';
import { triggerTask } from '~/utils/requests/task';
import { getGameStats, getLeaderboard } from '~/utils/requests/game';
import { formatPlaytime } from '~/utils/game-stats';
import { getChangelogs, type ChangelogItem } from '~/utils/requests/changelog';
import { useStateSSE } from '~/hooks/useStateSSE';
import { useTaskSSE } from '~/hooks/useTaskSSE';
import { useMediaQuery } from '~/hooks/useMediaQuery';
import { Times } from '~/utils/times';
import { clearLaunchState, loadLaunchState, saveLaunchState } from '~/utils/launch-storage';
import { computeLaunchPercent } from '~/utils/launch-progress';
import type { PlayerCountChartPoint } from '~/components/player-count-chart';
import LaunchDialog, { type LaunchMode } from '~/components/home/launch-dialog';
import LoadingButton from '~/components/loading-button';
import ServerStatusPanel from '~/components/home/server-status-panel';
import TypewriterText from '~/components/typewriter-text';
import {
	deriveHomeView,
	heroTitle,
	instanceFactOf,
	launchModeFor,
	type InstanceFact,
	type LaunchFact
} from '~/routes/home/hero-view';

export function meta({}: MetaArgs) {
	return [
		{ title: '首页 - Seatide 玩家中心' },
		{ name: 'description', content: 'Seatide 玩家中心：一键启动游戏、查看统计、排行榜与聊天。' }
	];
}

function statusLabel(props: {
	online: boolean;
	launching: boolean;
	percent: number | null;
	instance: Instance | null;
	instanceStatus: string;
}) {
	if (props.online) return { text: '服务器在线', tone: 'success' as const };
	if (props.launching)
		return {
			text: props.percent === null ? '正在启动' : `正在启动(${props.percent}%)`,
			tone: 'accent' as const
		};
	if (!props.instance) return { text: '服务器未启动', tone: 'default' as const };
	if (props.instanceStatus === 'Starting' || props.instanceStatus === 'Pending')
		return { text: '服务器启动中', tone: 'warning' as const };
	if (props.instanceStatus === 'Stopping')
		return { text: '实例关闭中', tone: 'warning' as const };
	if (props.instanceStatus === 'Stopped') return { text: '实例已关闭', tone: 'danger' as const };
	if (props.instanceStatus === 'Running') return { text: '服务器离线', tone: 'default' as const };
	return { text: '状态未知', tone: 'default' as const };
}

// 状态卡片「飞出 / 收回」的几何与时序：卡片在欢迎卡片内部时整体缩小并向内收，
// 飞出后回到 100% 尺寸。外层欢迎卡片先让位、再收拢，与卡片的缩放错开一个节拍。
// 桌面端卡片横向飞出（向左、收在欢迎卡片内），移动端改为纵向飞出（向下、落到欢迎卡片下方）。
const CARD_INSIDE_SCALE = 0.85;
const CARD_INSET = 40;
const CARD_OUT_MS = 640;
const CARD_IN_MS = 540;
const HERO_OUT_MS = 560;
const HERO_IN_MS = 500;
const STAGGER_MS = 70;
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
// 移动端卡片落到欢迎卡片下方时与卡片之间保留的间距，与首页根容器的 space-y-4 一致。
const MOBILE_CARD_GAP = 16;

// 启动任务成功时服务器已经可以连接，但首页的「在线」状态来自后端监控
// （默认每 5 秒轮询一次），任务完成与状态推送之间还有一段空档。
// 这段时间继续显示「正在启动」而不是退回未启动，超时后才放弃等待。
const SERVER_ONLINE_SYNC_MS = 20_000;

// 曲线展示最近 3 小时的实时人数：监控每 5 秒记录一个点，后端内存保留 3 小时。
const CHART_WINDOW_MS = 3 * 60 * 60 * 1000;
// 实时人数历史没有 SSE 推送，服务器在线期间用轮询近似实时更新。
const CHART_POLL_MS = 10_000;

function recentChartPoints(points: PlayerCountChartPoint[]): PlayerCountChartPoint[] {
	const cutoff = Date.now() - CHART_WINDOW_MS;
	return points.filter(p => new Date(p.time).getTime() >= cutoff);
}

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
	accentClass: string;
	children?: React.ReactNode;
	footer: string;
}) {
	const Icon = props.icon;
	return (
		<Link to={props.to} className="group block h-full">
			<Card className="card-interactive h-full border border-border/70 bg-surface">
				<Card.Header className="gap-3">
					<div className="flex items-center gap-2.5">
						<span
							className={
								'grid size-10 place-items-center rounded-xl ' + props.accentClass
							}
						>
							<Icon className="size-6" shapeRendering="crispEdges" />
						</span>
						<Card.Title className="text-xl">{props.title}</Card.Title>
					</div>
				</Card.Header>
				{props.children && (
					<Card.Content className="flex-none">
						{props.children}
					</Card.Content>
				)}
				<Card.Footer className="mt-auto justify-end">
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
	const [chartData, setChartData] = useState<PlayerCountChartPoint[]>([]);
	const [initialLoading, setInitialLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [ownStats, setOwnStats] = useState<GameStats | null>(null);
	const [ownStatsLoading, setOwnStatsLoading] = useState(false);
	const [topPlayers, setTopPlayers] = useState<LeaderboardEntry[]>([]);
	const [latestUpdates, setLatestUpdates] = useState<ChangelogItem[]>([]);

	const [launchTaskId, setLaunchTaskId] = useState<number | null>(null);
	const [launchMode, setLaunchMode] = useState<LaunchMode>('oneclick');
	// 当前任务之前已经完成的流程步数：deploy → start_server 交接时由上一任务的 step 记录，
	// 让整段启动流程的百分比连续。
	const [launchBaseSteps, setLaunchBaseSteps] = useState(0);
	// 本次启动流程的静态总步数；触发任务时由后端给出，前端不预填、也不随输出更新。
	const [launchTotalSteps, setLaunchTotalSteps] = useState(0);
	const [launchDialogOpen, setLaunchDialogOpen] = useState(false);
	const [launchTriggering, setLaunchTriggering] = useState(false);
	// deploy 任务完成到 start_server 任务创建之间没有运行中的任务，
	// 但启动流程尚未结束：用这个标记让状态卡片保持「正在启动」。
	const [launchHandoff, setLaunchHandoff] = useState(false);

	// 状态卡片「飞出欢迎卡片」动画：桌面横向飞出，移动端纵向飞出。
	const isDesktop = useMediaQuery('(min-width: 1024px)');
	const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
	const [layoutAnimated, setLayoutAnimated] = useState(false);
	const cardContentRef = useRef<HTMLDivElement>(null);
	const [cardHeight, setCardHeight] = useState(0);
	// 欢迎卡片自身内容的自然高度（含内边距与边框），用于让两侧卡片等高。
	const heroContentRef = useRef<HTMLDivElement>(null);
	const [welcomeHeight, setWelcomeHeight] = useState(0);
	// 移动端卡片落位所需的欢迎卡片内几何：内容距卡片外沿的距离、内容与卡片的间距。
	const [heroInset, setHeroInset] = useState(0);
	const [heroGap, setHeroGap] = useState(0);

	// 启动会话期间保持卡片在外；任务结束后短暂保留，等待服务器状态同步。
	const [launchSession, setLaunchSession] = useState(false);
	const launchTimerRef = useRef<number | null>(null);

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

	// 状态卡片的数据全部从同一份快照推导，而不是 REST 与 SSE 各自维护一份 state：
	// 刷新时两者并发更新，后到的旧值不会把较新的状态覆盖回去，渲染也不需要额外一帧。
	const serverSnapshot = srvSSE.value;
	const serverOnline = serverSnapshot
		? !serverSnapshot.Error && serverSnapshot.Value.online
		: false;
	const playerCount =
		serverSnapshot && !serverSnapshot.Error ? serverSnapshot.Value.playerCount : 0;
	// 实例状态在快照出错时仍保留后端最后一次成功获取的值：
	// 该值用于展示「运行中/已关闭」，与实例本身是否存在是两回事。
	const instanceStatus = instSSE.value ? instSSE.value.Value : '...';
	const spotState = spotSSE.value && !spotSSE.value.Error ? spotSSE.value.Value : null;

	const applyServerSnapshot = srvSSE.applySnapshot;
	const applyInstanceSnapshot = instSSE.applySnapshot;
	const applySpotSnapshot = spotSSE.applySnapshot;

	// 曲线数据没有 SSE 推送，刷新时的快照请求与在线期间的轮询可能乱序返回；
	// 记录请求序号，只让较新的请求结果写入，避免旧响应把新数据覆盖回去。
	const chartSeqRef = useRef(0);
	const chartAppliedSeqRef = useRef(0);
	const applyChartData = useCallback((seq: number, points: PlayerCountChartPoint[]) => {
		if (seq < chartAppliedSeqRef.current) return;
		chartAppliedSeqRef.current = seq;
		setChartData(recentChartPoints(points));
	}, []);

	const refreshAll = useCallback(async (silent = false) => {
		if (!silent) setRefreshing(true);
		const chartSeq = ++chartSeqRef.current;
		try {
			const [srvRes, chartRes, instRes, instStatusRes, spotRes] = await Promise.all([
				getServerStatus(),
				getPlayerCountRealtimeHistory(),
				getActiveInstance(),
				getInstanceStatus(),
				getSpotInterruption()
			]);
			// REST 快照和 SSE 推送走同一个入口，由 UpdatedAt 决定是否采纳，
			// 刷新时两者并发返回也不会让旧状态覆盖新状态。
			if (srvRes.error === null) applyServerSnapshot(srvRes.data!);
			if (chartRes.error === null) applyChartData(chartSeq, chartRes.data!);
			if (instRes.error === null) {
				setInstance(instRes.data);
			} else if (instRes.status === 404) {
				// 只有确定「没有活跃实例」时才清空；网络/服务端瞬时错误保留已有信息。
				setInstance(null);
			}
			if (instStatusRes.error === null) applyInstanceSnapshot(instStatusRes.data!);
			if (spotRes.error === null) applySpotSnapshot(spotRes.data!);
		} finally {
			setInitialLoading(false);
			if (!silent) setRefreshing(false);
		}
	}, [applyServerSnapshot, applyInstanceSnapshot, applySpotSnapshot, applyChartData]);

	const clearLaunchTimer = useCallback(() => {
		if (launchTimerRef.current !== null) {
			window.clearTimeout(launchTimerRef.current);
			launchTimerRef.current = null;
		}
	}, []);

	// 一次启动会话从任务创建持续到任务结束；结束后再等后端监控确认服务器在线。
	const beginLaunchSession = useCallback(() => {
		clearLaunchTimer();
		setLaunchSession(true);
	}, [clearLaunchTimer]);

	const endLaunchSession = useCallback(() => {
		clearLaunchTimer();
		setLaunchSession(false);
		setLaunchHandoff(false);
	}, [clearLaunchTimer]);

	const endLaunchSessionSoon = useCallback(
		(ms = 3000) => {
			clearLaunchTimer();
			launchTimerRef.current = window.setTimeout(() => {
				launchTimerRef.current = null;
				setLaunchSession(false);
			}, ms);
		},
		[clearLaunchTimer]
	);

	useEffect(() => {
		return () => {
			if (launchTimerRef.current !== null) window.clearTimeout(launchTimerRef.current);
		};
	}, []);

	// 页面刷新会丢失组件内状态；启动任务仍在后台运行时，从会话存储恢复跟踪，
// 状态卡片会因 launching 继续留在欢迎卡片外，进度弹窗也仍可重新打开。
	const restoredLaunchRef = useRef(false);
	useEffect(() => {
		if (restoredLaunchRef.current) return;
		restoredLaunchRef.current = true;
		const stored = loadLaunchState();
		if (!stored) return;
		setLaunchTaskId(stored.taskId);
		setLaunchMode(stored.mode);
		setLaunchBaseSteps(stored.baseSteps);
		setLaunchTotalSteps(stored.totalSteps);
		// 启动会话也要一并恢复：任务切换到下一步或结束时，卡片仍需留在外部。
		setLaunchSession(true);
	}, []);

	useEffect(() => {
		// 服务器已在线时卡片本来就在外，清掉启动后的临时保持。
		if (serverOnline) endLaunchSession();
	}, [serverOnline, endLaunchSession]);

	useEffect(() => {
		// 首次加载的数据决定了卡片的初始位置：这一帧直接落位，之后的状态变化才做动画。
		if (initialLoading || layoutAnimated) return;
		const raf = requestAnimationFrame(() => setLayoutAnimated(true));
		return () => cancelAnimationFrame(raf);
	}, [initialLoading, layoutAnimated]);

	useLayoutEffect(() => {
		const el = cardContentRef.current;
		if (!el) return;

		// 卡片层的布局尺寸由「外部」状态决定，内部状态通过 transform 缩放；
		// 必须读取不受 transform 影响的布局高度，否则会得到缩放后的值而反复回写。
		const measure = () => {
			const panel = el.parentElement;
			const style = panel ? getComputedStyle(panel) : null;
			const chrome = style
				? parseFloat(style.borderTopWidth) +
					parseFloat(style.borderBottomWidth) +
					parseFloat(style.paddingTop) +
					parseFloat(style.paddingBottom)
				: 0;
			setCardHeight(el.offsetHeight + chrome);
		};
		measure();

		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	}, [isDesktop]);

	useLayoutEffect(() => {
		const el = heroContentRef.current;
		if (!el) return;

		// 欢迎卡片的高度不能低于自身内容；测量内容加上内边距/描边，得到它需要的总高度。
		// 同时记录内容距卡片外沿的距离与内容/卡片的间距，供移动端纵向飞出时定位。
		const measure = () => {
			const inner = el.parentElement;
			const section = inner?.parentElement;
			const innerStyle = inner ? getComputedStyle(inner) : null;
			const sectionStyle = section ? getComputedStyle(section) : null;
			const paddingY = innerStyle
				? parseFloat(innerStyle.paddingTop) + parseFloat(innerStyle.paddingBottom)
				: 0;
			const borderY = sectionStyle
				? parseFloat(sectionStyle.borderTopWidth) +
					parseFloat(sectionStyle.borderBottomWidth)
				: 0;
			setWelcomeHeight(el.offsetHeight + paddingY + borderY);
			const paddingTop = innerStyle ? parseFloat(innerStyle.paddingTop) : 0;
			const borderTop = sectionStyle ? parseFloat(sectionStyle.borderTopWidth) : 0;
			setHeroInset(paddingTop + borderTop);
			// flex 布局下 rowGap 为 normal，不属于网格间距。
			const rowGap = innerStyle ? parseFloat(innerStyle.rowGap) : 0;
			setHeroGap(Number.isFinite(rowGap) ? rowGap : 0);
		};
		measure();

		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	}, [isDesktop]);

	useEffect(() => {
		refreshAll();
	}, [refreshAll]);

	// 在线期间轮询实时人数历史，让曲线跟随服务器动态增长；页面重新可见时立即补拉一次。
	// 用自调度的 setTimeout 串行请求，避免上一次还没返回就叠加新的轮询。
	useEffect(() => {
		if (!serverOnline) return;
		let cancelled = false;
		let inFlight = false;
		let timer: number | null = null;

		const poll = async () => {
			if (inFlight) return;
			inFlight = true;
			const seq = ++chartSeqRef.current;
			try {
				const res = await getPlayerCountRealtimeHistory();
				if (!cancelled && res.error === null) applyChartData(seq, res.data);
			} finally {
				inFlight = false;
				// 请求失败（网络中断等）也要继续轮询，而不是让曲线永久停在旧数据。
				if (!cancelled) timer = window.setTimeout(poll, CHART_POLL_MS);
			}
		};

		const onVisibilityChange = () => {
			if (document.visibilityState !== 'visible' || cancelled) return;
			if (timer !== null) {
				window.clearTimeout(timer);
				timer = null;
			}
			void poll();
		};

		void poll();
		document.addEventListener('visibilitychange', onVisibilityChange);
		return () => {
			cancelled = true;
			if (timer !== null) window.clearTimeout(timer);
			document.removeEventListener('visibilitychange', onVisibilityChange);
		};
	}, [serverOnline, applyChartData]);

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
		let cancelled = false;
		getChangelogs({ page: 1, pageSize: 3, sortBy: 'desc' }).then(res => {
			if (!cancelled && res.error === null) setLatestUpdates(res.data!.items ?? []);
		});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		const snapshot = instSSE.value;
		if (!snapshot?.Error) return;
		// 实例状态快照失败时，确认活跃实例是否仍然存在；瞬时错误不要清掉实例信息。
		let cancelled = false;
		getActiveInstance().then(res => {
			if (cancelled) return;
			if (res.error === null) setInstance(res.data);
			else if (res.status === 404) setInstance(null);
		});
		return () => {
			cancelled = true;
		};
	}, [instSSE.value]);

	useEffect(() => {
		if (!launchTaskId) return;
		const state = doneStateRef.current;

		// 记录已经处理过完成状态的任务，保证每个任务只推进一次下一步。
		// 切换任务时 useTaskSSE 会同步返回空快照，新任务不会带着上一个任务的 done。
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
			clearLaunchState();
			endLaunchSession();
			refreshAll(true);
			return;
		}

		if (launchMode === 'deploy') {
			toast.info('环境部署完成，正在启动服务器…');
			// 部署任务已经结束、启动服务器任务尚未创建，这段空档里没有运行中的任务。
			// 标记交接期，让状态卡片继续显示「正在启动」，而不是退回未启动状态。
			setLaunchHandoff(true);
			// 部署任务推进到的 step 就是后续 start_server 的起始步数；SSE 保证输出事件
			// 先于 task_done，这里读到的已经是最新值。
			const completedSteps = launchTask.step;
			// 先清掉已完成的部署任务：若刷新发生在下一步请求途中，宁可暂时不跟踪，
			// 也不要让刷新后的页面把 start_server 再触发一次。
			clearLaunchState();
			triggerTask('start_server', {}).then(res => {
				if (res.error !== null || !res.data) {
					toast.danger('启动服务器失败：' + (res.error ?? '未知错误'));
					endLaunchSession();
					refreshAll(true);
					return;
				}
				saveLaunchState(res.data.ID, 'start_server', completedSteps, res.data.total_steps);
				setLaunchBaseSteps(completedSteps);
				setLaunchTotalSteps(res.data.total_steps);
				setLaunchHandoff(false);
				setLaunchMode('start_server');
				setLaunchTaskId(res.data.ID);
				beginLaunchSession();
				refreshAll(true);
			});
			return;
		}

		toast.success(launchMode === 'oneclick' ? '游戏已就绪，快进入服务器吧' : '服务器已启动');
		setLaunchHandoff(false);
		clearLaunchState();
		// 任务成功只代表服务端已经可以连接；等后端监控把「在线」推送到首页后再收回卡片。
		endLaunchSessionSoon(SERVER_ONLINE_SYNC_MS);
		refreshAll(true);
	}, [
		launchTask.done,
		launchTask.error,
		launchTaskId,
		launchMode,
		refreshAll,
		beginLaunchSession,
		endLaunchSession,
		endLaunchSessionSoon
	]);

	useEffect(() => {
		if (!serverOnline || !launchTask.done) return;
		refreshAll(true);
	}, [serverOnline]);

	// 启动流程会跨越多次任务切换（deploy → start_server），任务之间没有运行中的任务；
	// 任务结束后也还要等后端监控确认在线。整段启动会话都算「启动中」，
	// 状态卡片才不会在任务边界退回未启动状态。
	const taskRunning = launchTaskId !== null && !launchTask.done;
	const launchPhase: LaunchFact = taskRunning
		? 'running'
		: launchHandoff
			? 'handoff'
			: launchSession && launchTaskId !== null
				? 'settling'
				: 'idle';
	const launchInProgress = launchPhase !== 'idle';

	// 百分比只依赖触发时拿到的静态总步数与单调递增的 step。
	// 刷新恢复时任务快照还在路上，步数是占位 0；这段时间不显示百分比，
	// 否则会把加载态渲染成真实的 0%，等快照回来再跳到真实进度。
	const launchPercent = launchTask.loading
		? null
		: computeLaunchPercent({
				step: launchTask.step,
				totalSteps: launchTotalSteps,
				baseSteps: launchBaseSteps,
				done: launchTask.done,
				hasFollowUpTask: launchMode === 'deploy'
			});

	// 动作推导使用有效的实例状态；快照报错时不能拿上一次的值决定「开启实例 / 启动服务器」。
	const instanceStatusFact =
		instSSE.value && !instSSE.value.Error ? instSSE.value.Value : null;
	const instanceFact = instanceFactOf(instance, instanceStatusFact);
	const address = instance?.ip || null;
	const hasAddress = address !== null;
	const derivedMode = launchModeFor(instanceFact, !!instance?.isDeployed);

	const status = statusLabel({
		online: serverOnline,
		launching: launchInProgress,
		percent: launchPercent,
		instance,
		instanceStatus
	});
	const hero = deriveHomeView({
		unbound: !user?.whitelist_uuid,
		launch: launchPhase,
		instance: instanceFact,
		instanceStopping: instanceStatusFact === 'Stopping',
		deployed: !!instance?.isDeployed,
		hasAddress,
		online: serverOnline,
		spotActive: !!spotState?.active
	});
	const title = heroTitle(hero);

	// 卡片位置由服务器状态直接推导：在线、启动中或启动后的短暂保持期间位于卡片外部。
	// 桌面端横向并排到右侧，移动端纵向落到欢迎卡片下方。
	const cardOutside = serverOnline || launchInProgress || launchSession;
	const animate = layoutAnimated && !reduceMotion;

	// 移动端：卡片层贴着欢迎卡片顶部布局，内部状态向下平移到内容之后并缩小，
	// 外部状态平移到整张欢迎卡片下方一个间距处。
	const mobileInsideTop = welcomeHeight - heroInset + heroGap;
	const mobileOutsideTop = welcomeHeight + MOBILE_CARD_GAP;
	const mobileCardTop = cardOutside ? mobileOutsideTop : mobileInsideTop;
	// 内部状态下欢迎卡片要容纳「间距 + 缩放后的卡片 + 内边距」，与桌面端把内缩算进高度同理。
	const mobileHeroHeight =
		welcomeHeight > 0 && cardHeight > 0
			? cardOutside
				? welcomeHeight
				: welcomeHeight + heroGap + CARD_INSIDE_SCALE * cardHeight
			: undefined;
	// 外层容器额外容纳落在外部的卡片；高度与卡片位移同步收放，避免卡片压住下方内容。
	const mobileWrapperHeight =
		mobileHeroHeight === undefined
			? undefined
			: cardOutside
				? mobileOutsideTop + cardHeight
				: mobileHeroHeight;

	// 两侧卡片共用一个高度：欢迎卡片取自身内容与状态卡片的较大值，
	// 状态卡片再按缩放比例反推布局高度，使内部状态在上下各留出 CARD_INSET 的内缩。
	const heroMinHeight = isDesktop
		? cardHeight > 0
			? Math.max(
					cardHeight * (cardOutside ? 1 : CARD_INSIDE_SCALE) +
						(cardOutside ? 0 : CARD_INSET * 2),
					welcomeHeight
				)
			: undefined
		: mobileHeroHeight;
	const cardLayerHeight = !isDesktop
		? undefined
		: heroMinHeight === undefined
			? undefined
			: cardOutside
				? heroMinHeight
				: (heroMinHeight - CARD_INSET * 2) / CARD_INSIDE_SCALE;
	// 减掉 1px 边框：让内部容器占满欢迎卡片，从而在卡片被状态卡片撑高时垂直居中内容。
	const heroInnerMinHeight =
		heroMinHeight !== undefined ? heroMinHeight - 2 : undefined;

	// 内→外：外层先让位；外→内：卡片先收回，外层随后补足。
	// 移动端是纵向让位，外层高度与卡片位移同步变化，避免卡片在收回途中越过下方内容。
	const heroTransition = !animate
		? undefined
		: isDesktop
			? cardOutside
				? `width ${HERO_OUT_MS}ms ${EASE_OUT}, min-height ${HERO_OUT_MS}ms ${EASE_OUT}`
				: `width ${HERO_IN_MS}ms ${EASE_OUT} ${STAGGER_MS}ms, min-height ${HERO_IN_MS}ms ${EASE_OUT} ${STAGGER_MS}ms`
			: `min-height ${cardOutside ? CARD_OUT_MS : CARD_IN_MS}ms ${EASE_OUT}`;
	const innerTransition = animate
		? cardOutside
			? `min-height ${HERO_OUT_MS}ms ${EASE_OUT}`
			: `min-height ${HERO_IN_MS}ms ${EASE_OUT} ${STAGGER_MS}ms`
		: undefined;
	const contentTransition = animate
		? cardOutside
			? `max-width ${HERO_OUT_MS}ms ${EASE_OUT}`
			: `max-width ${HERO_IN_MS}ms ${EASE_OUT} ${STAGGER_MS}ms`
		: undefined;
	const wrapperTransition = animate && !isDesktop
		? `height ${cardOutside ? CARD_OUT_MS : CARD_IN_MS}ms ${EASE_OUT}`
		: undefined;
	// 卡片层的布局盒恒在「外部」状态，内部状态通过 translate + scale 得到：
	// 布局尺寸不变，图表不会在动画期间反复 resize，缩放也更顺滑。
	const cardTransform = isDesktop
		? cardOutside
			? 'translate3d(0, 0, 0) scale(1)'
			: `translate3d(-${CARD_INSET}px, ${CARD_INSET}px, 0) scale(${CARD_INSIDE_SCALE})`
		: `translate3d(0, ${mobileCardTop}px, 0) scale(${cardOutside ? 1 : CARD_INSIDE_SCALE})`;
	const cardTransition = animate
		? cardOutside
			? `transform ${CARD_OUT_MS}ms ${EASE_OUT} ${STAGGER_MS}ms, height ${CARD_OUT_MS}ms ${EASE_OUT}`
			: `transform ${CARD_IN_MS}ms ${EASE_OUT}, height ${CARD_IN_MS}ms ${EASE_OUT}`
		: undefined;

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
		if (launchInProgress) {
			setLaunchDialogOpen(true);
			return;
		}
		clearLaunchState();
		setLaunchHandoff(false);
		setLaunchTaskId(null);
		setLaunchBaseSteps(0);
		setLaunchTotalSteps(0);
		setLaunchMode(hero.kind === 'ready' ? hero.mode : derivedMode);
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
				: launchMode === 'deploy'
					? { followedByStartServer: true }
					: {};

		clearLaunchState();
		setLaunchHandoff(false);
		setLaunchBaseSteps(0);
		setLaunchTotalSteps(0);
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

		saveLaunchState(res.data.ID, launchMode, 0, res.data.total_steps);
		setLaunchTotalSteps(res.data.total_steps);
		setLaunchTaskId(res.data.ID);
		// 启动已开始，默认收起进度弹窗，让首页可以看到状态卡片飞出；状态卡片右上角的「启动进度」可重新打开。
		setLaunchDialogOpen(false);
		// 启动任务已真正开始，让状态卡片从欢迎卡片中移出。
		beginLaunchSession();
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
		} else if (instanceFact === 'starting') {
			toast.info('实例正在启动，请稍候');
		} else {
			setLaunchTaskId(null);
			setLaunchMode(derivedMode);
			setLaunchDialogOpen(true);
		}
		navigate('/', { replace: true });
	}, [
		isStartShortcut,
		initialLoading,
		serverOnline,
		user?.whitelist_uuid,
		instanceFact,
		derivedMode,
		navigate
	]);

	const canLaunch = !!user?.whitelist_uuid;
	const primaryDisabled = !canLaunch;

	return (
		<div className="space-y-4">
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

			<div
				className="relative"
				style={
					isDesktop
						? undefined
						: { height: mobileWrapperHeight, transition: wrapperTransition }
				}
			>
				<section
					className="hero-surface relative overflow-hidden rounded-3xl border border-border shadow-sm"
					style={{
						width: isDesktop ? (cardOutside ? 'calc(50% - 1rem)' : '100%') : undefined,
						minHeight: heroMinHeight,
						transition: heroTransition
					}}
				>
					<div className="hero-grid pointer-events-none absolute inset-0" />
					<div
						className={
							isDesktop
								? 'relative flex flex-col justify-center p-6 sm:p-10'
								: 'relative grid gap-8 p-6 sm:p-10'
						}
						style={
							isDesktop
								? { minHeight: heroInnerMinHeight, transition: innerTransition }
								: undefined
						}
					>
						<div
							ref={heroContentRef}
							style={
								isDesktop
									? { maxWidth: cardOutside ? '100%' : '52%', transition: contentTransition }
									: undefined
							}
						>
							{initialLoading ? (
								// 状态数据未就绪时不展示标题与操作按钮，用骨架屏占住它们的位置。
								<div className="space-y-7">
									<Skeleton className="h-10 w-2/3 rounded-lg sm:h-[3.375rem]" />
									<Skeleton className="h-12 w-36 rounded-xl" />
								</div>
							) : (
								<>
									<h1 className="max-w-xl text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl">
										<TypewriterText text={title} />
									</h1>

									{hero.kind === 'problem' ? (
										// 问题状态下启动流程无法自愈，只保留反馈入口作为主操作。
										<div className="mt-7 flex flex-wrap items-center gap-2.5">
											<Button size="lg">反馈问题</Button>
										</div>
									) : hero.kind === 'unbound' ? (
										<div className="mt-7 flex flex-wrap items-center gap-2.5">
											<Button size="lg" onPress={() => navigate('/profile')}>
												立即绑定
											</Button>
											<Button
												size="lg"
												variant="secondary"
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
									) : hero.kind === 'online' ? (
										// 服务器已在线但实例/地址还没同步时按钮保持禁用态占位，
										// 避免标题先切到「欢迎回来」而操作区整块消失。
										<div className="mt-7 flex flex-wrap items-center gap-2.5">
											<Button size="lg" isDisabled={!hero.hasAddress} onPress={copyAddress}>
												<CopyIcon className="size-4" />
												复制 IP 地址
											</Button>
											<Button size="lg" variant="secondary" onPress={() => navigate('/chat')}>
												去聊天
											</Button>
										</div>
									) : hero.kind === 'launching' ? (
										<div className="mt-7 flex flex-wrap items-center gap-2.5">
											<Button size="lg" onPress={() => setLaunchDialogOpen(true)}>
												启动进度
											</Button>
										</div>
									) : hero.kind === 'waiting' ? (
										<div className="mt-7 flex flex-wrap items-center gap-2.5">
											<LoadingButton size="lg" isDisabled isPending>
												{instanceStatusFact === 'Stopping' ? '实例关闭中' : '实例启动中'}
											</LoadingButton>
										</div>
									) : (
										<div className="mt-7 flex flex-wrap items-center gap-2.5">
											<LoadingButton
												size="lg"
												onPress={openLaunchDialog}
												leadingIcon={<PlayIcon className="size-4" />}
												isDisabled={primaryDisabled}
												isPending={launchTriggering}
											>
												启动游戏
											</LoadingButton>
										</div>
									)}
								</>
							)}
						</div>
					</div>
				</section>

				<div
					className={
						'absolute top-0 z-10 will-change-transform ' +
						(isDesktop ? 'right-0 w-1/2 origin-top-right' : 'inset-x-0 origin-top')
					}
					style={{
						height: cardLayerHeight,
						transform: cardTransform,
						transition: cardTransition
					}}
				>
					<ServerStatusPanel
						status={status}
						online={serverOnline}
						playerCount={playerCount}
						chartData={chartData}
						loading={initialLoading}
						instance={instance}
						instanceStatus={instanceStatus}
						onRefresh={() => refreshAll()}
						refreshing={refreshing}
						floating={cardOutside}
						fill={isDesktop}
						contentRef={cardContentRef}
					/>
				</div>
			</div>

			<div className="grid gap-4 md:grid-cols-3">
				<QuickCard
					to={user?.whitelist_uuid ? `/stats/${user.whitelist_uuid}` : '/stats'}
					icon={Analytics}
					title="统计"
					accentClass="bg-accent-soft text-accent-soft-foreground"
					footer="查看完整统计"
				>
					{ownStatsLoading ? (
						<div className="grid grid-cols-3 gap-3">
							{Array.from({ length: 3 }, (_, i) => (
								<Skeleton key={i} className="h-12 rounded-lg" />
							))}
						</div>
					) : ownStats ? (
						<div className="grid grid-cols-3 gap-3">
							<MiniStat label="游玩时长" value={formatPlaytime(ownStats.playtime)} />
							<MiniStat
								label="成就进度"
								value={`${ownStats.advancement_progress.completed}/${ownStats.advancement_progress.total}`}
							/>
							<MiniStat label="最长连续在线" value={`${ownStats.join_streak} 天`} />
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
					to="/updates"
					icon={Megaphone}
					title="更新日志"
					accentClass="bg-success-soft text-success-soft-foreground"
					footer="查看更新日志"
				>
					{latestUpdates.length > 0 ? (
						<div className="space-y-2">
							{latestUpdates.map(update => (
								<div key={update.id} className="flex items-center gap-2 text-sm">
									<span className="min-w-0 flex-1 truncate">{update.title}</span>
									<span className="shrink-0 text-xs text-muted">
										{Times.formatDate(update.created_at, 'M/D')}
									</span>
								</div>
							))}
						</div>
					) : (
						<p className="text-sm text-muted">新的更新内容会第一时间出现在这里。</p>
					)}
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
				percent={launchPercent}
				handoff={launchHandoff}
				error={launchTask.error}
				launching={launchTriggering}
				onConfirm={handleConfirmLaunch}
			/>
		</div>
	);
}
