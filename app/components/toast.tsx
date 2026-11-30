import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircleIcon, CheckCircle2Icon, InfoIcon, XIcon } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
	id: number;
	title: string;
	kind: ToastKind;
}

let nextId = 1;
let items: ToastItem[] = [];
const listeners = new Set<(items: ToastItem[]) => void>();

function emit() {
	const snapshot = [...items];
	for (const listener of listeners) listener(snapshot);
}

function remove(id: number) {
	items = items.filter(item => item.id !== id);
	emit();
}

function push(title: string, kind: ToastKind, timeout: number) {
	const id = nextId++;
	items = [...items, { id, title, kind }];
	emit();
	if (timeout > 0) window.setTimeout(() => remove(id), timeout);
	return id;
}

export const Toast = {
	run(title: string, kind: ToastKind = 'info', timeout = 3200) {
		return push(title, kind, timeout);
	},
	success(title: string, timeout = 3200) {
		return push(title, 'success', timeout);
	},
	error(title: string, timeout = 4000) {
		return push(title, 'error', timeout);
	},
	info(title: string, timeout = 3200) {
		return push(title, 'info', timeout);
	}
};

const ICONS = {
	success: CheckCircle2Icon,
	error: AlertCircleIcon,
	info: InfoIcon
};

const ICON_STYLE = {
	success: 'text-success',
	error: 'text-danger',
	info: 'text-accent'
};

export function ToastHost() {
	const [list, setList] = useState<ToastItem[]>(items);

	useEffect(() => {
		listeners.add(setList);
		return () => {
			listeners.delete(setList);
		};
	}, []);

	return createPortal(
		<div
			aria-live="polite"
			className="pointer-events-none fixed inset-x-0 top-4 z-[100001] flex flex-col items-center gap-2 px-4"
		>
			{list.map(item => {
				const Icon = ICONS[item.kind];
				return (
					<div
						key={item.id}
						role={item.kind === 'error' ? 'alert' : 'status'}
						className="pointer-events-auto flex w-full max-w-md items-start gap-2.5 rounded-xl border border-border bg-overlay px-3.5 py-2.5 text-sm text-foreground shadow-lg"
						style={{ animation: 'FadeIn .18s ease-out' }}
					>
						<Icon className={`mt-0.5 size-4 shrink-0 ${ICON_STYLE[item.kind]}`} />
						<span className="min-w-0 flex-1 leading-relaxed">{item.title}</span>
						<button
							type="button"
							aria-label="关闭提示"
							onClick={() => remove(item.id)}
							className="-me-1 -mt-0.5 rounded-md p-1 text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
						>
							<XIcon className="size-3.5" />
						</button>
					</div>
				);
			})}
		</div>,
		document.body
	);
}