import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Button, Tooltip } from '@heroui/react';
import Dialog from '~/components/dialog';

interface OnlineStatusSectionProps {
	onlineDates: string[];
}

function formatDateStr(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

function formatDateDisplay(d: Date): string {
	return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

const DAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function getLast7Days(): Date[] {
	const today = new Date();
	const days: Date[] = [];
	for (let i = 6; i >= 0; i--) {
		const d = new Date(today);
		d.setDate(today.getDate() - i);
		days.push(d);
	}
	return days;
}

const DATA_START_DATE = '2026-05-12';

const NO_DATA_CELL_STYLE: CSSProperties = {
	backgroundColor: 'var(--surface-secondary)',
	backgroundImage:
		'linear-gradient(to top right, transparent calc(50% - 0.5px), var(--border) calc(50% - 0.5px), var(--border) calc(50% + 0.5px), transparent calc(50% + 0.5px))'
};

function ContributionGrid({ onlineDates }: { onlineDates: string[] }) {
	const onlineSet = useMemo(() => new Set(onlineDates), [onlineDates]);

	const { weeks, monthAtCol } = useMemo(() => {
		const today = new Date();
		today.setHours(0, 0, 0, 0);
		const start = new Date(today);
		start.setDate(today.getDate() - 60);

		const startDay = start.getDay();
		start.setDate(start.getDate() - startDay);

		const end = new Date(today);
		const endDay = end.getDay();
		if (endDay < 6) end.setDate(end.getDate() + (6 - endDay));

		const weeks: Date[][] = [];
		const current = new Date(start);
		while (current <= end) {
			const week: Date[] = [];
			for (let d = 0; d < 7; d++) {
				week.push(new Date(current));
				current.setDate(current.getDate() + 1);
			}
			weeks.push(week);
		}

		const monthAtCol: Record<number, string> = {};
		weeks.forEach((week, ci) => {
			const m = week[0].getMonth();
			if (ci === 0 || weeks[ci - 1][0].getMonth() !== m) {
				monthAtCol[ci] = `${m + 1}月`;
			}
		});

		return { weeks, monthAtCol };
	}, []);

	const colCount = weeks.length;

	return (
		<div className="w-full min-w-[400px] max-w-[440px]">
			<div
				className="grid gap-[10px]"
				style={{
					gridTemplateColumns: `20px repeat(${colCount}, 1fr)`,
					gridTemplateRows: `18px repeat(7, auto)`
				}}
			>
				<div />
				{weeks.map((_, wi) => (
					<div key={`mh-${wi}`} className="relative overflow-visible">
						{monthAtCol[wi] && (
							<span className="absolute left-0 top-0 whitespace-nowrap text-[11px] text-muted">
								{monthAtCol[wi]}
							</span>
						)}
					</div>
				))}

				{[0, 1, 2, 3, 4, 5, 6].map(row => (
					<div key={`row-${row}`} className="contents">
						<div className="flex items-center text-[11px] leading-none text-muted">
							{row % 2 === 0 ? DAY_LABELS[row] : ''}
						</div>
						{weeks.map((week, col) => {
							const day = week[row];
							const key = formatDateStr(day);

							if (day > new Date()) {
								return (
									<div
										key={`${col}-${row}`}
										aria-hidden
										style={{ aspectRatio: '1' }}
									/>
								);
							}

							const online = onlineSet.has(key);
							const isBeforeData = key < DATA_START_DATE;
							const isToday = key === formatDateStr(new Date());
							const status = isBeforeData ? '无数据' : online ? '在线' : '不在线';

							return (
								<Tooltip key={`${col}-${row}`} delay={0}>
									<Tooltip.Trigger
										aria-label={`${formatDateDisplay(day)} ${status}`}
										tabIndex={-1}
										className={`rounded-md ${
											isToday
												? 'border-2 border-accent'
												: isBeforeData
													? 'border border-border'
													: ''
										} ${
											isBeforeData
												? ''
												: online
													? 'bg-success'
													: 'bg-surface-tertiary'
										}`}
										style={
											isBeforeData
												? { ...NO_DATA_CELL_STYLE, aspectRatio: '1' }
												: { aspectRatio: '1' }
										}
									/>
									<Tooltip.Content className="flex flex-col gap-0.5">
										<span className="font-medium">{formatDateDisplay(day)}</span>
										<span>{status}</span>
									</Tooltip.Content>
								</Tooltip>
							);
						})}
					</div>
				))}
			</div>
			<div className="mt-3 flex items-center justify-end gap-2 text-[11px] text-muted">
				<span>无数据</span>
				<div
					className="size-3.5 rounded border border-border"
					style={NO_DATA_CELL_STYLE}
				/>
				<span>不在线</span>
				<div className="size-3.5 rounded bg-surface-tertiary" />
				<span>在线</span>
				<div className="size-3.5 rounded bg-success" />
				<span>今天</span>
				<div className="size-3.5 rounded border-2 border-accent bg-surface-tertiary" />
			</div>
		</div>
	);
}

export function OnlineStatusSection({ onlineDates }: OnlineStatusSectionProps) {
	const [dialogOpen, setDialogOpen] = useState(false);

	const normalizedDates = useMemo(() => onlineDates.map(d => d.slice(0, 10)), [onlineDates]);
	const onlineSet = useMemo(() => new Set(normalizedDates), [normalizedDates]);
	const last7Days = useMemo(() => getLast7Days(), []);

	const dayElements = useMemo(
		() =>
			last7Days.map(d => {
				const key = formatDateStr(d);
				const online = onlineSet.has(key);
				const dayLabel = `${d.getMonth() + 1}/${d.getDate()}`;

				return (
					<div key={key} className="flex flex-col items-center gap-1">
						{online ? (
							<div className="flex size-8 items-center justify-center rounded-full bg-success text-sm font-bold text-success-foreground">
								✓
							</div>
						) : (
							<div className="size-8 rounded-full border-2 border-border" />
						)}
						<span className="text-[11px] text-muted">{dayLabel}</span>
					</div>
				);
			}),
		[last7Days, onlineSet]
	);

	return (
		<>
			<div>
				<div className="mb-2 flex items-center justify-between">
					<span className="text-[11px] uppercase tracking-wider text-muted">近 7 天在线</span>
					<Button size="sm" variant="ghost" onPress={() => setDialogOpen(true)}>
						查看近期
					</Button>
				</div>
				<div className="flex flex-wrap justify-center gap-2 py-1 sm:justify-between">
					{dayElements}
				</div>
			</div>

			<Dialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				title="近期在线情况"
				size="md"
				footer={
					<Button variant="tertiary" onPress={() => setDialogOpen(false)}>
						关闭
					</Button>
				}
			>
				<div className="flex justify-center overflow-x-auto">
					<ContributionGrid onlineDates={normalizedDates} />
				</div>
			</Dialog>
		</>
	);
}