import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Avatar, Popover, Skeleton } from '@heroui/react';
import type { LeaderboardEntry } from '~/utils/requests/game';
import { getStatLeaderboard } from '~/utils/requests/game';
import {
	formatDistanceCm,
	formatHearts,
	formatPlaytimeHours
} from '~/components/game-statistics/stat-section';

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
			<span className="w-5 shrink-0 text-center text-xs font-medium tabular-nums text-muted">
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
	const openTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const closeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const triggerRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);

	const handlePointerEnter = useCallback((event: ReactPointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		clearTimeout(closeTimerRef.current);
		clearTimeout(openTimerRef.current);
		openTimerRef.current = setTimeout(() => setOpen(true), 120);
	}, []);

	const handlePointerLeave = useCallback((event: ReactPointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		clearTimeout(openTimerRef.current);
		clearTimeout(closeTimerRef.current);
		closeTimerRef.current = setTimeout(() => setOpen(false), 150);
	}, []);

	const handleContentEnter = useCallback((event: ReactPointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		clearTimeout(closeTimerRef.current);
	}, []);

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

	useEffect(() => {
		return () => {
			clearTimeout(openTimerRef.current);
			clearTimeout(closeTimerRef.current);
		};
	}, []);

	useEffect(() => {
		if (!open) return;
		const handlePointerDown = (event: PointerEvent) => {
			if (!(event.target instanceof Node)) return;
			if (triggerRef.current?.contains(event.target)) return;
			if (contentRef.current?.contains(event.target)) return;
			setOpen(false);
		};
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') setOpen(false);
		};
		document.addEventListener('pointerdown', handlePointerDown, true);
		document.addEventListener('keydown', handleKeyDown);
		return () => {
			document.removeEventListener('pointerdown', handlePointerDown, true);
			document.removeEventListener('keydown', handleKeyDown);
		};
	}, [open]);

	return (
		<Popover isOpen={open} onOpenChange={setOpen}>
			<Popover.Trigger
				ref={triggerRef}
				aria-label={`查看${label}排行`}
				className="block w-full rounded-xl text-left outline-none transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-accent"
				onPointerEnter={handlePointerEnter}
				onPointerLeave={handlePointerLeave}
			>
				{children}
			</Popover.Trigger>
			<Popover.Content
				ref={contentRef}
				placement="bottom"
				offset={8}
				isNonModal
				onPointerEnter={handleContentEnter}
				onPointerLeave={handlePointerLeave}
				className="w-80 max-w-[calc(100vw-2rem)]"
			>
				<Popover.Dialog>
					<Popover.Heading className="mb-2 text-xs font-medium text-muted">
						{label}排行
					</Popover.Heading>
					{loading || (!entries && !fetchedRef.current) ? (
						<div className="flex h-64 max-h-[50vh] flex-col gap-1.5 py-1">
							{Array.from({ length: 8 }).map((_, i) => (
								<Skeleton key={i} className="flex-1 rounded-lg" />
							))}
						</div>
					) : entries && entries.length > 0 ? (
						<div className="h-64 max-h-[50vh] space-y-0.5 overflow-y-auto pe-1">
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
						<div className="flex h-64 max-h-[50vh] items-center justify-center text-center text-xs text-muted">暂无排行数据</div>
					)}
				</Popover.Dialog>
			</Popover.Content>
		</Popover>
	);
}