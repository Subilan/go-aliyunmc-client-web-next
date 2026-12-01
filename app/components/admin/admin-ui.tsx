import type { ReactNode } from 'react';
import { Card, Pagination, Skeleton, Table, cn } from '@heroui/react';
import type { LucideIcon } from 'lucide-react';

type Tone = 'default' | 'accent' | 'success' | 'warning' | 'danger';

const TONE_CLASS: Record<Tone, string> = {
	default: 'bg-default text-default-foreground',
	accent: 'bg-accent-soft text-accent-soft-foreground',
	success: 'bg-success-soft text-success-soft-foreground',
	warning: 'bg-warning-soft text-warning-soft-foreground',
	danger: 'bg-danger-soft text-danger-soft-foreground'
};

/** 管理端顶部的小指标卡片。 */
export function AdminStat(props: {
	label: ReactNode;
	value: ReactNode;
	hint?: ReactNode;
	icon?: LucideIcon;
	tone?: Tone;
	className?: string;
}) {
	const Icon = props.icon;
	return (
		<Card className={cn('h-full p-4 sm:p-5', props.className)}>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<div className="text-xs font-medium text-muted">{props.label}</div>
					<div className="mt-1.5 truncate text-xl font-semibold tabular-nums sm:text-2xl">
						{props.value}
					</div>
					{props.hint && <div className="mt-1 text-xs text-muted">{props.hint}</div>}
				</div>
				{Icon && (
					<span
						className={cn(
							'grid size-9 shrink-0 place-items-center rounded-xl',
							TONE_CLASS[props.tone ?? 'default']
						)}
					>
						<Icon className="size-4" />
					</span>
				)}
			</div>
		</Card>
	);
}

/** 带标题与操作区的管理端卡片。 */
export function SectionCard(props: {
	title: ReactNode;
	description?: ReactNode;
	actions?: ReactNode;
	children: ReactNode;
	className?: string;
	bodyClassName?: string;
}) {
	return (
		<Card className={cn('p-5 sm:p-6', props.className)}>
			<Card.Header>
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div className="min-w-0">
						<Card.Title>{props.title}</Card.Title>
						{props.description && (
							<Card.Description>{props.description}</Card.Description>
						)}
					</div>
					{props.actions && (
						<div className="flex shrink-0 flex-wrap items-center gap-2">
							{props.actions}
						</div>
					)}
				</div>
			</Card.Header>
			<Card.Content className={props.bodyClassName}>{props.children}</Card.Content>
		</Card>
	);
}

function pageItems(current: number, total: number): Array<number | 'start-ellipsis' | 'end-ellipsis'> {
	if (total <= 7) {
		return Array.from({ length: total }, (_, index) => index + 1);
	}

	const items: Array<number | 'start-ellipsis' | 'end-ellipsis'> = [1];
	const start = Math.max(2, current - 1);
	const end = Math.min(total - 1, current + 1);
	if (start > 2) items.push('start-ellipsis');
	for (let page = start; page <= end; page++) items.push(page);
	if (end < total - 1) items.push('end-ellipsis');
	items.push(total);
	return items;
}

/**
 * 列表分页条。`page` 与 `onPageChange` 均使用 0 起始的下标，
 * 与后端 offset 字段保持同一套语义。
 */
export function PaginationBar(props: {
	page: number;
	pageSize: number;
	total: number;
	onPageChange: (page: number) => void;
	className?: string;
}) {
	const totalPages = Math.max(1, Math.ceil(props.total / props.pageSize));
	const current = Math.min(props.page + 1, totalPages);

	return (
		<Pagination size="sm" className={cn('flex-wrap justify-between gap-3', props.className)}>
			<Pagination.Summary>
				共 {props.total} 条
				<span className="hidden sm:inline">
					{' '}
					· 第 {current}/{totalPages} 页
				</span>
			</Pagination.Summary>
			<Pagination.Content>
				<Pagination.Item>
					<Pagination.Previous
						isDisabled={props.page <= 0}
						onPress={() => props.onPageChange(props.page - 1)}
						aria-label="上一页"
					>
						<Pagination.PreviousIcon />
					</Pagination.Previous>
				</Pagination.Item>
				{pageItems(current, totalPages).map(item =>
					typeof item === 'number' ? (
						<Pagination.Item key={item}>
							<Pagination.Link
								isActive={item === current}
								onPress={() => props.onPageChange(item - 1)}
							>
								{item}
							</Pagination.Link>
						</Pagination.Item>
					) : (
						<Pagination.Item key={item}>
							<Pagination.Ellipsis />
						</Pagination.Item>
					)
				)}
				<Pagination.Item>
					<Pagination.Next
						isDisabled={props.page >= totalPages - 1}
						onPress={() => props.onPageChange(props.page + 1)}
						aria-label="下一页"
					>
						<Pagination.NextIcon />
					</Pagination.Next>
				</Pagination.Item>
			</Pagination.Content>
		</Pagination>
	);
}

/** HeroUI Table 加载中的占位行。返回数组，避免 collection 解析额外的 Fragment 层。 */
export function TableSkeletonRows(props: { columns: number; rows?: number }) {
	const rows = props.rows ?? 6;
	return Array.from({ length: rows }, (_, rowIndex) => (
		<Table.Row key={`skeleton-${rowIndex}`} id={`skeleton-${rowIndex}`}>
			{Array.from({ length: props.columns }, (_, columnIndex) => (
				<Table.Cell key={columnIndex}>
					<Skeleton
						className={cn(
							'h-4 rounded',
							columnIndex === 0 ? 'w-8' : 'w-20',
							columnIndex === props.columns - 1 && 'ml-auto'
						)}
					/>
				</Table.Cell>
			))}
		</Table.Row>
	));
}
