import type { ReactNode } from 'react';

export function MetricItem(props: { title: string; children?: ReactNode; centered?: boolean }) {
	return (
		<div className={props.centered ? 'text-center' : undefined}>
			<div className="mb-1.5 text-[11px] uppercase tracking-wider text-muted">
				{props.title}
			</div>
			<div className="text-lg font-semibold tabular-nums leading-tight">
				{props.children ?? '—'}
			</div>
		</div>
	);
}