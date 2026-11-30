import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { MetaArgs } from 'react-router';
import {
	Button,
	Card,
	Chip,
	Skeleton,
	SearchField,
	Tabs
} from '@heroui/react';
import {
	AlertTriangleIcon,
	ChevronDownIcon,
	ChevronRightIcon,
	TrophyIcon
} from 'lucide-react';
import { Analytics } from 'pixelarticons/react/Analytics.js';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import { MetricItem } from '~/components/metric-item';
import { SkinModel } from '~/components/game-statistics/skin-model';
import { AdvancementItem } from '~/components/game-statistics/advancement-item';
import { AdvancementMetrics } from '~/components/game-statistics/advancement-metrics';
import { StatSection } from '~/components/game-statistics/stat-section';
import { MiscStatsBento } from '~/components/game-statistics/misc-stats-bento';
import { SearchResults } from '~/components/game-statistics/search-results';
import { OnlineStatusSection } from '~/components/game-statistics/online-status-section';
import { getGameStats, getSortedAdvancements } from '~/utils/requests/game';
import type { AdvancementEntry, GameStats } from '~/utils/requests/game';
import { Times } from '~/utils/times';

export function meta({}: MetaArgs) {
	return [
		{ title: '玩家统计 - Seatide' },
		{ name: 'description', content: '查看玩家在游戏中的冒险数据与成就进度。' }
	];
}

function getTotalMoveDistance(stats: GameStats['stats']): number {
	const custom = stats?.['minecraft:custom'];
	if (!custom) return 0;
	let total = 0;
	for (const key of Object.keys(custom)) {
		if (key.endsWith('_cm')) total += custom[key];
	}
	return total;
}

function Info() {
	return (
		<>
			<p>
				游戏统计页面的数据来自 Minecraft 自带的统计功能。此页面对其中的数据进行了整理，
				以便你快速回顾自己的冒险进度。在游戏中，你也可以从暂停菜单进入统计信息界面。
			</p>
			<h4>数据时效</h4>
			<p>数据只会在服务器开启时同步，间隔约 5 分钟。</p>
			<p>登录相关数据从 2026 年 5 月 12 日开始记录。</p>
			<h4>隐私</h4>
			<p>
				默认情况下，其他具有白名单的玩家也能访问你的统计页面。如果你不希望这样，
				可以在「个人资料 → 偏好设置」中把统计页面设为不公开。
			</p>
		</>
	);
}

export default function GameStatistics() {
	const { uuid } = useParams();
	const navigate = useNavigate();
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [advancements, setAdvancements] = useState<AdvancementEntry[] | null>(null);
	const [gameStats, setGameStats] = useState<GameStats | null>(null);
	const [tab, setTab] = useState('achievements');
	const [showUncompleted, setShowUncompleted] = useState(false);
	const [query, setQuery] = useState('');

	useEffect(() => {
		if (!uuid) return;
		let cancelled = false;
		setLoading(true);
		setError(null);

		Promise.all([getSortedAdvancements(uuid), getGameStats(uuid)]).then(
			([advRes, statsRes]) => {
				if (cancelled) return;

				if (advRes.error !== null || statsRes.error !== null) {
					const status = advRes.status || statsRes.status;
					if (status === 404) setError('暂无此玩家的统计数据');
					else if (status === 403) setError('该玩家将统计页面设为私密');
					else setError('获取统计数据失败，请稍后再试');
					setLoading(false);
					return;
				}

				setAdvancements(advRes.data);
				setGameStats(statsRes.data);
				setLoading(false);
			}
		);

		return () => {
			cancelled = true;
		};
	}, [uuid]);

	const completed = useMemo(
		() => (advancements ?? []).filter(a => a.done),
		[advancements]
	);
	const uncompleted = useMemo(
		() => (advancements ?? []).filter(a => !a.done),
		[advancements]
	);

	if (loading) {
		return (
			<>
				<PageHeader
					icon={<Analytics className="size-6" shapeRendering="crispEdges" />}
					title="玩家统计"
					description="正在整理这位冒险家的旅程记录…"
					info={<Info />}
				/>
				<div className="space-y-4">
					<Card>
						<Card.Content className="flex flex-col gap-6 p-6 md:flex-row">
							<Skeleton className="mx-auto h-72 w-44 rounded-2xl" />
							<div className="flex-1 space-y-4">
								<Skeleton className="h-8 w-48 rounded-lg" />
								<div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
									{Array.from({ length: 5 }).map((_, i) => (
										<Skeleton key={i} className="h-14 rounded-lg" />
									))}
								</div>
								<Skeleton className="h-20 rounded-xl" />
							</div>
						</Card.Content>
					</Card>
					<Skeleton className="h-10 w-72 rounded-xl" />
					<Skeleton className="h-80 rounded-2xl" />
				</div>
			</>
		);
	}

	if (error || !gameStats || !advancements) {
		return (
			<>
				<PageHeader
					icon={<Analytics className="size-6" shapeRendering="crispEdges" />}
					title="玩家统计"
					info={<Info />}
				/>
				<EmptyState
					icon={AlertTriangleIcon}
					iconClassName="text-warning bg-warning-soft"
					title="无法查看统计"
					description={error ?? '暂无数据'}
					action={
						<Button variant="secondary" onPress={() => navigate('/leaderboard')}>
							<TrophyIcon className="size-4" />
							去排行榜看看
						</Button>
					}
					className="py-20"
				/>
			</>
		);
	}

	const advProgress = gameStats.advancement_progress;
	const isSearching = query.trim().length > 0;

	return (
		<>
			<PageHeader
				icon={<Analytics className="size-6" shapeRendering="crispEdges" />}
				title="玩家统计"
				description="每一段旅程都值得被记录。"
				info={<Info />}
				actions={
					<Button variant="secondary" onPress={() => navigate('/leaderboard')}>
						<TrophyIcon className="size-4" />
						排行榜
					</Button>
				}
			/>

			<div className="space-y-6">
				<Card className="overflow-visible">
					<Card.Content className="flex flex-col-reverse items-center gap-8 p-6 md:flex-row md:items-center md:p-8">
						<div className="shrink-0">
							<SkinModel uuid={uuid!} />
						</div>
						<div className="w-full flex-1">
							<div className="flex flex-wrap items-center gap-2">
								<h2 className="font-minecraft text-3xl leading-tight">
									{gameStats.player_name}
								</h2>
								<Chip size="sm" variant="soft" color="accent">
									Seatide 冒险家
								</Chip>
							</div>
							<div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
								<MetricItem title="游玩时长">
									{gameStats.playtime > 0
										? `${(gameStats.playtime / 20 / 3600).toFixed(1)}h`
										: '—'}
								</MetricItem>
								<MetricItem title="连续登录">{gameStats.join_streak} 天</MetricItem>
								<MetricItem title="最近在线">
									{gameStats.last_seen
										? Times.formatFromNow(gameStats.last_seen)
										: '—'}
								</MetricItem>
								<MetricItem title="成就进度">
									{advProgress.completed}/{advProgress.total}
								</MetricItem>
								<MetricItem title="移动距离">
									{`${(getTotalMoveDistance(gameStats.stats) / 100).toFixed(0)} 格`}
								</MetricItem>
							</div>
							<div className="mt-6 border-t border-separator pt-4">
								<OnlineStatusSection onlineDates={gameStats.online_dates} />
							</div>
						</div>
					</Card.Content>
				</Card>

				<Tabs selectedKey={tab} onSelectionChange={key => setTab(String(key))}>
					<Tabs.ListContainer>
						<Tabs.List aria-label="统计分类">
							<Tabs.Tab id="achievements">
								成就
								<Tabs.Indicator />
							</Tabs.Tab>
							<Tabs.Tab id="game-data">
								游戏数据
								<Tabs.Indicator />
							</Tabs.Tab>
							<Tabs.Tab id="more-stats">
								更多统计
								<Tabs.Indicator />
							</Tabs.Tab>
						</Tabs.List>
					</Tabs.ListContainer>

					<Tabs.Panel id="achievements" className="pt-5">
						<Card>
							<Card.Content className="p-5 sm:p-6">
								{advancements.length === 0 ? (
									<p className="text-sm text-muted">暂无成就数据</p>
								) : (
									<>
										<AdvancementMetrics advProgress={advProgress} />
										<div className="mt-5 flex items-center justify-between gap-2">
											<h3 className="text-sm font-semibold">
												已完成
												<span className="ms-1.5 font-normal text-muted">
													{completed.length} 项
												</span>
											</h3>
										</div>
										<div className="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
											{completed.map(a => (
												<AdvancementItem key={a.resourceLocation} a={a} completed />
											))}
										</div>

										{uncompleted.length > 0 && (
											<div className="mt-5 border-t border-separator pt-4">
												<Button
													variant="ghost"
													size="sm"
													onPress={() => setShowUncompleted(v => !v)}
													className="mb-1"
												>
													{showUncompleted ? (
														<ChevronDownIcon className="size-4" />
													) : (
														<ChevronRightIcon className="size-4" />
													)}
													未完成（{uncompleted.length}）
												</Button>
												{showUncompleted && (
													<div className="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
														{uncompleted.map(a => (
															<AdvancementItem
																key={a.resourceLocation}
																a={a}
																completed={false}
															/>
														))}
													</div>
												)}
											</div>
										)}
									</>
								)}
							</Card.Content>
						</Card>
					</Tabs.Panel>

					<Tabs.Panel id="game-data" className="pt-5">
						<Card>
							<Card.Header>
								<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
									<div>
										<Card.Title>游戏数据</Card.Title>
										<Card.Description>
											按类别整理的 Minecraft 内置统计。
										</Card.Description>
									</div>
									<SearchField
										value={query}
										onChange={setQuery}
										aria-label="搜索统计项"
										className="w-full sm:w-64"
									>
										<SearchField.Group>
											<SearchField.SearchIcon />
											<SearchField.Input placeholder="搜索统计项" />
											<SearchField.ClearButton />
										</SearchField.Group>
									</SearchField>
								</div>
							</Card.Header>
							<Card.Content>
								{isSearching ? (
									<SearchResults gameStats={gameStats} searchQuery={query} />
								) : (
									<div className="flex flex-col divide-y divide-separator">
										<StatSection
											layout="horizontal"
											icon="/game_icons/used.png"
											label="使用或放置"
											description="使用物品或放置方块的次数"
											stats={gameStats}
											name="minecraft:used"
										/>
										<StatSection
											layout="horizontal"
											icon="/game_icons/picked_up.png"
											label="拾取"
											description="从地上捡起的物品个数"
											stats={gameStats}
											name="minecraft:picked_up"
										/>
										<StatSection
											layout="horizontal"
											icon="/game_icons/mined.png"
											label="挖掘"
											description="挖掘的方块个数"
											stats={gameStats}
											name="minecraft:mined"
										/>
										<StatSection
											layout="horizontal"
											icon="/game_icons/killed.png"
											label="击杀"
											description="击杀的生物个数"
											stats={gameStats}
											name="minecraft:killed"
										/>
										<StatSection
											layout="horizontal"
											icon="/game_icons/killed_by.png"
											label="死于"
											description="被这些生物击杀的次数"
											stats={gameStats}
											name="minecraft:killed_by"
										/>
										<StatSection
											layout="horizontal"
											icon="/game_icons/crafted.png"
											label="制造"
											description="制造的物品个数"
											stats={gameStats}
											name="minecraft:crafted"
										/>
										<StatSection
											layout="horizontal"
											icon="/game_icons/broken.png"
											label="损坏"
											description="损坏的工具个数"
											stats={gameStats}
											name="minecraft:broken"
										/>
									</div>
								)}
							</Card.Content>
						</Card>
					</Tabs.Panel>

					<Tabs.Panel id="more-stats" className="pt-5">
						<Card>
							<Card.Header>
								<Card.Title>更多统计</Card.Title>
								<Card.Description>
									把鼠标移到或点击任意数据，可以查看这项数据在服务器中的排行。
								</Card.Description>
							</Card.Header>
							<Card.Content>
								<MiscStatsBento stats={gameStats} playerUuid={uuid} />
							</Card.Content>
						</Card>
					</Tabs.Panel>
				</Tabs>
			</div>
		</>
	);
}