import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Avatar, Skeleton } from '@heroui/react';
import type { LeaderboardEntry } from '~/utils/requests/game';
import { getStatLeaderboard } from '~/utils/requests/game';
import {
	formatDistanceCm,
	formatHearts,
	formatPlaytimeHours
} from '~/components/game-statistics/stat-section';
import Dialog from '~/components/dialog';

export type FormatType = 'distance' | 'time' | 'number' | 'hearts';

interface StatLeaderboardPopoverProps {
	metric: string;
	label: string;
	format: FormatType;
	playerUuid?: string;
	children: ReactNode;
}

function formatLeaderboardValue(value: number, format: FormatType): string {
	switch (format) {
		case 'distance':
			return formatDistanceCm(value);
		case 'time':
			return formatPlaytimeHours(value, true);
		case 'hearts':
			return formatHearts(value);
		default:
			return value.toLocaleString();
	}
}

function LeaderboardRow({
	entry,
	format,
	index,
	isSelf
}: {
	entry: LeaderboardEntry;
	format: FormatType;
	index: number;
	isSelf: boolean;
}) {
	return (
		<div
			className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${
				isSelf ? 'bg-accent-soft' : ''
			}`}
		>
			<span className="w-5 shrink-0 text-right text-xs font-medium tabular-nums text-muted">
				{index + 1}
			</span>
			<Avatar size="sm" className="size-6 shrink-0">
				<Avatar.Image
					alt={entry.player_name}
					src={`https://minotar.net/helm/${entry.uuid}/48.png`}
				/>
				<Avatar.Fallback className="text-[10px]">
					{entry.player_name.slice(0, 2)}
				</Avatar.Fallback>
			</Avatar>
			<span className={`flex-1 truncate text-sm ${isSelf ? 'font-semibold' : ''}`}>
				{entry.player_name}
			</span>
			<span className="shrink-0 text-sm font-medium tabular-nums">
				{formatLeaderboardValue(entry.value, format)}
			</span>
		</div>
	);
}

export function StatLeaderboardPopover({
	metric,
	label,
	format,
	playerUuid,
	children
}: StatLeaderboardPopoverProps) {
	const [open, setOpen] = useState(false);
	const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
	const [loading, setLoading] = useState(false);
	const fetchedRef = useRef(false);
	const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	const doFetch = useCallback(async () => {
		if (fetchedRef.current) return;
		setLoading(true);
		try {
			const res = await getStatLeaderboard(metric);
			if (res.error === null && res.data) setEntries(res.data);
		} finally {
			setLoading(false);
			fetchedRef.current = true;
		}
	}, [metric]);

	useEffect(() => {
		if (open && !fetchedRef.current) {
			debounceRef.current = setTimeout(doFetch, 250);
		}
		return () => clearTimeout(debounceRef.current);
	}, [open, doFetch]);

	return (
		<>
			<button
				type="button"
				className="w-full rounded-xl text-left outline-none transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-accent"
				onClick={() => setOpen(true)}
			>
				{children}
			</button>
			<Dialog open={open} onOpenChange={setOpen} title={`${label}排行`} size="sm">
				<div>
					<div className="mb-2 flex items-center justify-between">
						<span className="text-xs font-medium text-muted">{label}排行</span>
						<span className="text-[11px] text-muted">全服前 20 名</span>
					</div>
					{loading ? (
						<div className="space-y-1.5 py-1">
							{Array.from({ length: 5 }).map((_, i) => (
								<Skeleton key={i} className="h-7 rounded-lg" />
							))}
						</div>
					) : entries && entries.length > 0 ? (
						<div className="max-h-[50vh] space-y-0.5 overflow-y-auto pe-1">
							{entries.slice(0, 20).map((entry, i) => (
								<LeaderboardRow
									key={entry.uuid}
									entry={entry}
									format={format}
									index={i}
									isSelf={playerUuid === entry.uuid}
								/>
							))}
						</div>
					) : (
						<div className="py-6 text-center text-xs text-muted">暂无排行数据</div>
					)}
				</div>
			</Dialog>
		</>
	);
}