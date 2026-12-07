import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { MetaArgs } from 'react-router';
import { Avatar, Button, Card, Skeleton } from '@heroui/react';
import { toast } from '~/utils/toast';
import { TrophyIcon } from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';
import { Blocks } from 'pixelarticons/react/Blocks.js';
import { Calendar } from 'pixelarticons/react/Calendar.js';
import { Clock } from 'pixelarticons/react/Clock.js';
import { Fire } from 'pixelarticons/react/Fire.js';
import { Map } from 'pixelarticons/react/Map.js';
import { SpeedFast } from 'pixelarticons/react/SpeedFast.js';
import { Star } from 'pixelarticons/react/Star.js';
import { Sword } from 'pixelarticons/react/Sword.js';
import { Trophy } from 'pixelarticons/react/Trophy.js';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import { Req } from '~/utils/requests/Req';
import type { LeaderboardEntry } from '~/utils/requests/game';

type PixelIcon = ComponentType<SVGProps<SVGSVGElement>>;

const METRICS: Record<
	string,
	{
		label: string;
		unit: string;
		decimals: number;
		divisor: number;
		icon: PixelIcon;
	}
> = {
	minecraft_playtime: {
		label: '游戏时长',
		unit: '小时',
		decimals: 1,
		divisor: 3600 * 20,
		icon: Clock
	},
	achievements: { label: '成就数量', unit: '个', decimals: 0, divisor: 1, icon: Star },
	distance: { label: '移动距离', unit: 'km', decimals: 2, divisor: 1, icon: Map },
	mob_kills: { label: '生物击杀', unit: '个', decimals: 0, divisor: 1, icon: Sword },
	blocks_mined: { label: '挖掘方块', unit: '个', decimals: 0, divisor: 1, icon: Blocks },
	avg_move_distance: {
		label: '平均移速',
		unit: 'km/h',
		decimals: 2,
		divisor: 1,
		icon: SpeedFast
	},
	login_days: { label: '在线天数', unit: '天', decimals: 0, divisor: 1, icon: Calendar },
	join_streak: { label: '最长连续在线', unit: '天', decimals: 0, divisor: 1, icon: Fire }
};

function LeaderboardInfo() {
	return (
		<>
			<p>
				排行榜使用 Minecraft 内置的玩家数据，对进入过服务器的玩家进行排名，
				用来展示全服玩家的游戏进展。
			</p>
			<p>排行榜数据约有 5 分钟延迟，服务器离线时不会同步。</p>
			<h4>不参与排行榜</h4>
			<p>
				如果你不希望自己的游戏名出现在排行榜中，可以在「个人资料 → 偏好设置」中关闭
				「参与排行榜」。此设置会立即生效。
			</p>
			<h4>指标解释</h4>
			<ul>
				<li>游戏时长：进行游戏的总时长，含挂机时间，不含暂停游戏的时间。</li>
				<li>成就数量：完成的游戏成就数量。</li>
				<li>移动距离：在游戏中移动的累计距离，一米对应一格。</li>
				<li>生物击杀：在游戏中击杀的生物总数。</li>
				<li>挖掘方块：挖掘（鼠标左键）的方块总数，含作物收割等。</li>
				<li>平均移速：总移动距离除以总游戏时长得到的理论平均速度。</li>
				<li>在线天数：在线过的不同日期总数。</li>
				<li>最长连续在线：历史上每天至少在线一次的连续天数最大值。</li>
			</ul>
			<p>在线相关数据从 2026 年 5 月 12 日开始记录。</p>
		</>
	);
}

export function meta({}: MetaArgs) {
	return [
		{ title: '排行榜 - Seatide 玩家中心' },
		{ name: 'description', content: '浏览服务器玩家各项指标的排行榜。' }
	];
}

function PlayerAvatar({ entry, size }: { entry: LeaderboardEntry; size: 'sm' | 'md' | 'lg' }) {
	return (
		<Avatar size={size}>
			<Avatar.Image
				alt={entry.player_name}
				src={`https://minotar.net/helm/${entry.uuid}/96.png`}
			/>
			<Avatar.Fallback>{entry.player_name.slice(0, 2)}</Avatar.Fallback>
		</Avatar>
	);
}

function PodiumCard(props: {
	entry: LeaderboardEntry;
	rank: number;
	value: string;
	unit: string;
}) {
	const styles = ['bg-accent/20', 'bg-surface-tertiary', 'bg-warning/25'];
	const rankColor = ['text-accent', 'text-muted', 'text-warning-soft-foreground'];

	return (
		<Link to={`/stats/${props.entry.uuid}`} className="block">
			<Card className={`card-interactive relative h-full overflow-hidden ${styles[props.rank - 1]}`}>
				<span
					aria-hidden="true"
					className={`pointer-events-none absolute -bottom-3 -right-3 select-none font-minecraft text-8xl leading-none tabular-nums opacity-15 sm:text-9xl ${rankColor[props.rank - 1]}`}
				>
					{props.rank}
				</span>
				<Card.Content className="relative flex items-center gap-3 p-4 sm:flex-col sm:p-5 sm:text-center">
					<div className="shrink-0">
						<PlayerAvatar entry={props.entry} size="md" />
					</div>
					<div className="min-w-0 flex-1">
						<div className="truncate text-sm font-medium sm:text-base">{props.entry.player_name}</div>
					</div>
					<div className="shrink-0 text-right sm:text-center">
						<div className="text-xl font-semibold tabular-nums leading-none sm:text-2xl">
							{props.value}
						</div>
						<div className="mt-1 text-[11px] text-muted">{props.unit}</div>
					</div>
				</Card.Content>
			</Card>
		</Link>
	);
}

function LeaderboardSkeleton() {
	return (
		<div className="space-y-5" aria-hidden="true">
			<div className="grid gap-5 sm:grid-cols-3">
				{/* Mirrors PodiumCard: outline-modifier order keeps the visual
				    placement (1st center, 2nd left, 3rd right) in sync with the real cards */}
				{[2, 1, 3].map((rank, i) => (
					<Card
						key={rank}
						className={`overflow-hidden ${['bg-accent/20', 'bg-surface-tertiary', 'bg-warning/25'][rank - 1]} ${['sm:order-1', 'sm:order-2', 'sm:order-3'][i]}`}
					>
						<Card.Content className="relative flex items-center gap-3 p-4 sm:flex-col sm:p-5 sm:text-center">
							<Skeleton className="size-10 shrink-0 rounded-full sm:size-12" />
							<div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:w-full sm:items-center">
								<Skeleton className="h-4 w-24 rounded-md sm:h-[17px]" />
							</div>
							<div className="flex shrink-0 flex-col items-end gap-1.5 sm:items-center">
								<Skeleton className="h-6 w-16 rounded-md" />
								<Skeleton className="h-3 w-8 rounded-md" />
							</div>
						</Card.Content>
					</Card>
				))}
			</div>

			<Card className="overflow-hidden p-0">
				<Card.Content className="divide-y divide-separator gap-0 p-0">
					{Array.from({ length: 8 }).map((_, i) => (
						<div key={i} className="flex items-center gap-3 px-4 py-3">
							<Skeleton className="h-4 w-7 shrink-0 rounded-md" />
							<Skeleton className="size-6 shrink-0 rounded-full" />
							<div className="min-w-0 flex-1">
								<Skeleton className="h-4 w-2/5 max-w-40 rounded-md" />
							</div>
							<div className="flex shrink-0 items-baseline gap-1">
								<Skeleton className="h-4 w-12 rounded-md" />
								<Skeleton className="h-3 w-6 rounded-md" />
							</div>
						</div>
					))}
				</Card.Content>
			</Card>
		</div>
	);
}

export default function Leaderboard() {
	const [metric, setMetric] = useState('minecraft_playtime');
	const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		Req.getLeaderboard(metric).then(res => {
			if (cancelled) return;
			setLoading(false);
			if (res.error === null) {
				setEntries(res.data!);
			} else {
				setEntries([]);
				toast.danger(typeof res.error === 'string' ? res.error : '获取排行榜失败');
			}
		});
		return () => {
			cancelled = true;
		};
	}, [metric]);

	const info = METRICS[metric];
	const formatValue = (value: number) =>
		(value / info.divisor).toFixed(info.decimals);
	const top = entries.slice(0, 3);
	const rest = entries.slice(3);

	return (
		<>
			<PageHeader
				icon={<Trophy shapeRendering="crispEdges" />}
				title="排行榜"
				info={<LeaderboardInfo />}
			/>

			<div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
				{Object.entries(METRICS).map(([key, m]) => {
					const Icon = m.icon;
					return (
						<Button
							key={key}
							size="sm"
							variant={metric === key ? 'primary' : 'outline'}
							onPress={() => setMetric(key)}
							className="shrink-0"
						>
							<Icon className="size-4" shapeRendering="crispEdges" aria-hidden="true" />
							{m.label}
						</Button>
					);
				})}
			</div>

			{loading ? (
				<LeaderboardSkeleton />
			) : entries.length === 0 ? (
				<EmptyState
					icon={TrophyIcon}
					title="暂无排行数据"
					description="等服务器同步玩家数据后，这里就会出现排名。"
					className="py-20"
				/>
			) : (
				<div className="space-y-5">
					<div className="grid gap-5 sm:grid-cols-3">
						{top.map((entry, i) => (
							<div key={entry.uuid} className={i === 0 ? 'sm:order-2' : i === 1 ? 'sm:order-1' : 'sm:order-3'}>
								<PodiumCard
									entry={entry}
									rank={i + 1}
									value={formatValue(entry.value)}
									unit={info.unit}
								/>
							</div>
						))}
					</div>

					{rest.length > 0 && (
						<Card className="overflow-hidden p-0">
							{/* gap-0 cancels Card.Content's default 4px flex gap so row
							    backgrounds/dividers sit flush against each other */}
							<Card.Content className="divide-y divide-separator gap-0 p-0">
								{rest.map((entry, i) => {
									const rank = i + 4;
									return (
										<Link
											key={entry.uuid}
											to={`/stats/${entry.uuid}`}
											className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-secondary"
										>
											<span className="w-7 shrink-0 text-sm font-medium tabular-nums text-muted">
												#{rank}
											</span>
											<PlayerAvatar entry={entry} size="sm" />
											<div className="min-w-0 flex-1">
												<span className="truncate text-sm">{entry.player_name}</span>
											</div>
											<div className="shrink-0 text-right">
												<span className="text-sm font-semibold tabular-nums">
													{formatValue(entry.value)}
												</span>
												<span className="ms-1 text-[11px] text-muted">{info.unit}</span>
											</div>
										</Link>
									);
								})}
							</Card.Content>
						</Card>
					)}
				</div>
			)}
		</>
	);
}