import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, cn } from '@heroui/react';
import { XIcon } from 'lucide-react';

type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SIZE_CLASS: Record<DialogSize, string> = {
	sm: 'sm:max-w-sm',
	md: 'sm:max-w-lg',
	lg: 'sm:max-w-xl',
	xl: 'sm:max-w-2xl',
	'2xl': 'sm:max-w-4xl'
};

export interface DialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title?: ReactNode;
	description?: ReactNode;
	children?: ReactNode;
	footer?: ReactNode;
	size?: DialogSize;
	className?: string;
	bodyClassName?: string;
	hideClose?: boolean;
	dismissible?: boolean;
}

/**
 * A small portal dialog built on HeroUI primitives.
 *
 * HeroUI v3's `Modal.Backdrop` does not compose reliably with this app's
 * Tailwind layer setup (its backdrop paints above its own dialog), so we keep
 * the visual language but own the overlay and focus behaviour here.
 */
export default function Dialog({
	open,
	onOpenChange,
	title,
	description,
	children,
	footer,
	size = 'md',
	className,
	bodyClassName,
	hideClose = false,
	dismissible = true
}: DialogProps) {
	const panelRef = useRef<HTMLDivElement>(null);
	const titleId = useId();
	const onOpenChangeRef = useRef(onOpenChange);
	const dismissibleRef = useRef(dismissible);
	onOpenChangeRef.current = onOpenChange;
	dismissibleRef.current = dismissible;

	useEffect(() => {
		if (!open) return;
		const previousFocus = document.activeElement as HTMLElement | null;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		const timer = window.setTimeout(() => panelRef.current?.focus(), 0);
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape' && dismissibleRef.current) onOpenChangeRef.current(false);
		};
		document.addEventListener('keydown', onKeyDown);

		return () => {
			window.clearTimeout(timer);
			document.removeEventListener('keydown', onKeyDown);
			document.body.style.overflow = previousOverflow;
			previousFocus?.focus?.();
		};
		// 只依赖 open：父组件每次渲染都会传入新的 onOpenChange / dismissible，
		// 若写进依赖会导致 effect 每次重跑，弹窗内的输入框每输入一个字符就失焦一次。
	}, [open]);

	if (!open) return null;

	return createPortal(
		<div className="fixed inset-0 z-[100000] flex items-end justify-center p-0 sm:items-center sm:p-6">
			<div
				aria-hidden="true"
				className="absolute inset-0 bg-black/50"
				style={{ animation: 'FadeIn .16s ease-out' }}
				onClick={() => dismissible && onOpenChange(false)}
			/>
			<div
				ref={panelRef}
				role="dialog"
				aria-modal="true"
				aria-labelledby={title ? titleId : undefined}
				tabIndex={-1}
				className={cn(
					'relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-border bg-overlay text-foreground shadow-2xl outline-none sm:rounded-3xl',
					SIZE_CLASS[size],
					className
				)}
				style={{ animation: 'overlay-zoom-in .18s cubic-bezier(0.2, 0, 0, 1)' }}
			>
				{(title || !hideClose) && (
					<div className="flex items-start gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
						<div className="min-w-0 flex-1">
							{title && (
								<h2 id={titleId} className="text-lg font-semibold tracking-tight">
									{title}
								</h2>
							)}
							{description && <p className="mt-1 text-sm text-muted">{description}</p>}
						</div>
						{!hideClose && (
							<Button
								isIconOnly
								size="sm"
								variant="ghost"
								aria-label="关闭"
								onPress={() => onOpenChange(false)}
								className="-me-1 -mt-1 shrink-0"
							>
								<XIcon className="size-4" />
							</Button>
						)}
					</div>
				)}
				<div className={cn('min-h-0 overflow-y-auto px-5 py-4 sm:px-6', bodyClassName)}>
					{children}
				</div>
				{footer && (
					<div className="flex flex-col-reverse gap-2 border-t border-separator px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
						{footer}
					</div>
				)}
			</div>
		</div>,
		document.body
	);
}