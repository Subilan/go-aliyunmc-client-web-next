import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { MetaArgs } from 'react-router';
import { Avatar, Button, Card, Chip, Skeleton, toast } from '@heroui/react';
import { CrownIcon, TrophyIcon } from 'lucide-react';
import { Trophy } from 'pixelarticons/react/Trophy.js';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import { UserContext } from '~/contexts/user';
import { Req } from '~/utils/requests/Req';
import type { LeaderboardEntry } from '~/utils/requests/game';

const METRICS: Record<string, { label: string; unit: string; decimals: number; divisor: number }> =
	{
		minecraft_playtime: { label: '游戏时长', unit: '小时', decimals: 1, divisor: 3600 * 20 },
		achievements: { label: '成就数量', unit: '个', decimals: 0, divisor: 1 },
		distance: { label: '移动距离', unit: 'km', decimals: 2, divisor: 1 },
		mob_kills: { label: '生物击杀', unit: '个', decimals: 0, divisor: 1 },
		blocks_mined: { label: '挖掘方块', unit: '个', decimals: 0, divisor: 1 },
		avg_move_distance: { label: '平均移速', unit: 'km/h', decimals: 2, divisor: 1 },
		login_days: { label: '登录天数', unit: '天', decimals: 0, divisor: 1 },
		join_streak: { label: '连续登录', unit: '天', decimals: 0, divisor: 1 }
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
				<li>登录天数：进入过服务器的不同日期总数。</li>
				<li>连续登录：最长连续登录（每天至少上线一次）的天数。</li>
			</ul>
			<p>登录相关数据从 2026 年 5 月 12 日开始记录。</p>
		</>
	);
}

export function meta({}: MetaArgs) {
	return [
		{ title: '排行榜 - Seatide' },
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
	const styles = [
		'border-accent/50 bg-accent-soft/50',
		'border-border bg-surface-secondary/60',
		'border-warning/40 bg-warning-soft/30'
	];
	const rankColor = ['text-accent', 'text-muted', 'text-warning-soft-foreground'];
	const isFirst = props.rank === 1;

	return (
		<Link to={`/stats/${props.entry.uuid}`} className="block">
			<Card
				className={`h-full border ${styles[props.rank - 1]} transition-transform hover:-translate-y-0.5`}
			>
				<Card.Content className="flex items-center gap-3 p-4 sm:flex-col sm:p-5 sm:text-center">
					<div className="relative shrink-0">
						<PlayerAvatar entry={props.entry} size={isFirst ? 'lg' : 'md'} />
						{isFirst && (
							<span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-accent text-accent-foreground">
								<CrownIcon className="size-3" />
							</span>
						)}
					</div>
					<div className="min-w-0 flex-1">
						<div className={`text-xs font-semibold tracking-wider ${rankColor[props.rank - 1]}`}>
							#{props.rank}
						</div>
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

export default function Leaderboard() {
	const user = useContext(UserContext);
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
				icon={<Trophy className="size-6" shapeRendering="crispEdges" />}
				title="排行榜"
				description="看看谁在这片海域留下了最多的足迹。"
				info={<LeaderboardInfo />}
			/>

			<div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
				{Object.entries(METRICS).map(([key, m]) => (
					<Button
						key={key}
						size="sm"
						variant={metric === key ? 'primary' : 'outline'}
						onPress={() => setMetric(key)}
						className="shrink-0"
					>
						{m.label}
					</Button>
				))}
			</div>

			{loading ? (
				<div className="space-y-4">
					<div className="grid gap-3 sm:grid-cols-3">
						{Array.from({ length: 3 }).map((_, i) => (
							<Skeleton key={i} className="h-28 rounded-2xl" />
						))}
					</div>
					<Skeleton className="h-80 rounded-2xl" />
				</div>
			) : entries.length === 0 ? (
				<EmptyState
					icon={TrophyIcon}
					title="暂无排行数据"
					description="等服务器同步玩家数据后，这里就会出现排名。"
					className="py-20"
				/>
			) : (
				<div className="space-y-5">
					<div className="grid gap-3 sm:grid-cols-3">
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
						<Card className="overflow-hidden">
							<Card.Content className="divide-y divide-separator p-0">
								{rest.map((entry, i) => {
									const rank = i + 4;
									const isSelf = user?.whitelist_uuid === entry.uuid;
									return (
										<Link
											key={entry.uuid}
											to={`/stats/${entry.uuid}`}
											className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-secondary ${
												isSelf ? 'bg-accent-soft/60' : ''
											}`}
										>
											<span className="w-7 shrink-0 text-sm font-medium tabular-nums text-muted">
												#{rank}
											</span>
											<PlayerAvatar entry={entry} size="sm" />
											<div className="min-w-0 flex-1">
												<span className={`truncate text-sm ${isSelf ? 'font-semibold' : ''}`}>
													{entry.player_name}
												</span>
												{isSelf && (
													<Chip size="sm" variant="soft" color="accent" className="ms-2">
														你
													</Chip>
												)}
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

					<p className="text-center text-xs text-muted">
						{entries.length} 位玩家参与排名 · 点击任意玩家可查看其统计
					</p>
				</div>
			)}
		</>
	);
}