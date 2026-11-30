import type { ComponentType, ReactNode } from 'react';
import { Spinner } from '@heroui/react';
import { cn } from '@heroui/react';

export default function EmptyState(props: {
	title?: ReactNode;
	description?: ReactNode;
	icon?: ComponentType<{ className?: string }>;
	iconClassName?: string;
	action?: ReactNode;
	className?: string;
}) {
	const Icon = props.icon;
	return (
		<div
			className={cn(
				'flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface/40 px-6 py-14 text-center',
				props.className
			)}
		>
			{Icon && (
				<span
					className={cn(
						'grid size-12 place-items-center rounded-2xl bg-surface-secondary text-muted',
						props.iconClassName
					)}
				>
					<Icon className="size-6" />
				</span>
			)}
			{props.title && <div className="text-base font-medium">{props.title}</div>}
			{props.description && (
				<div className="max-w-md text-sm leading-relaxed text-muted">{props.description}</div>
			)}
			{props.action && <div className="mt-1">{props.action}</div>}
		</div>
	);
}

export function LoadingEmptyState(props: { description?: ReactNode; className?: string }) {
	return (
		<div className={cn('flex flex-col items-center justify-center gap-3 py-14', props.className)}>
			<Spinner size="lg" />
			<p className="text-sm text-muted">{props.description ?? '加载中…'}</p>
		</div>
	);
}