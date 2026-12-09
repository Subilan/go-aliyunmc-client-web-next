import { formatPlaytime } from '~/utils/game-stats';
import type { GameStats } from '~/utils/requests/game';
import { Times } from '~/utils/times';

const ACTIVITY_DAYS = 14;

function dayKey(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

function recentActivity(onlineDates: string[]) {
	const activeDates = new Set(onlineDates.map(date => date.slice(0, 10)));
	const today = new Date();

	return Array.from({ length: ACTIVITY_DAYS }, (_, index) => {
		const date = new Date(
			today.getFullYear(),
			today.getMonth(),
			today.getDate() - (ACTIVITY_DAYS - 1 - index)
		);
		const key = dayKey(date);
		return { key, active: activeDates.has(key) };
	});
}

export default function HomeStatsPreview({ stats }: { stats: GameStats }) {
	const activity = recentActivity(stats.online_dates);
	const activeDays = activity.filter(day => day.active).length;
	const progress = stats.advancement_progress;
	const progressPercent =
		progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;

	return (
		<div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
			<div className="grid grid-cols-3 gap-2">
				<div className="min-w-0">
					<div className="whitespace-nowrap text-[9px] uppercase tracking-wider text-muted lg:text-[10px]">
						累计游玩
					</div>
					<div className="mt-1 text-xl font-semibold leading-none tabular-nums lg:text-2xl">
						{formatPlaytime(stats.playtime)}
					</div>
				</div>
				<div className="min-w-0">
					<div className="whitespace-nowrap text-[9px] uppercase tracking-wider text-muted lg:text-[10px]">
						最长连续在线
					</div>
					<div className="mt-1 text-xl font-semibold leading-none tabular-nums lg:text-2xl">
						{stats.join_streak} 天
					</div>
				</div>
				<div className="min-w-0">
					<div className="whitespace-nowrap text-[9px] uppercase tracking-wider text-muted lg:text-[10px]">
						最近在线
					</div>
					<div className="mt-1 truncate text-xl font-semibold leading-none lg:text-2xl">
						{stats.last_seen ? Times.formatFromNow(stats.last_seen) : '—'}
					</div>
				</div>
			</div>

			<div>
				<div className="flex items-center justify-between gap-2">
					<span className="text-[11px] uppercase tracking-wider text-muted">
						最近 {ACTIVITY_DAYS} 天活跃
					</span>
					<span className="text-xs tabular-nums text-muted">{activeDays} 天</span>
				</div>
				<div
					className="mt-2 flex gap-1"
					role="img"
					aria-label={`最近 ${ACTIVITY_DAYS} 天活跃 ${activeDays} 天`}
				>
					{activity.map(day => (
						<span
							key={day.key}
							title={`${day.key}${day.active ? ' 活跃' : ' 未活跃'}`}
							className={`h-2.5 flex-1 rounded-[2px] ${
								day.active ? 'bg-accent' : 'bg-surface-secondary'
							}`}
						/>
					))}
				</div>
			</div>

			<div className="min-w-0">
				<div className="flex items-center justify-between gap-2">
					<span className="text-[11px] uppercase tracking-wider text-muted">成就进度</span>
					<span className="text-xs tabular-nums text-muted">{progressPercent}%</span>
				</div>
				<div className="mt-1 flex items-baseline gap-1">
					<span className="text-lg font-semibold tabular-nums">{progress.completed}</span>
					<span className="text-xs text-muted">/ {progress.total}</span>
				</div>
				<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-secondary">
					<div
						className="h-full rounded-full bg-accent"
						style={{ width: `${progressPercent}%` }}
					/>
				</div>
			</div>
		</div>
	);
}
