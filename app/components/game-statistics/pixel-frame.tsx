import type { ReactNode } from 'react';
import { cn } from '@heroui/react';

interface PixelFrameProps {
	children: ReactNode;
	/** Outer box: sizing and border colour. */
	className?: string;
	/** Inner panel: the surface the content sits on. */
	panelClassName?: string;
}

/**
 * Minecraft-style stepped frame. The outer box paints the border colour and
 * the inner panel is inset by the border width; both use the same 2px-step
 * polygon from `app.css`, so the corners are pixel staircases instead of a
 * CSS border-radius.
 */
export function PixelFrame({ children, className, panelClassName }: PixelFrameProps) {
	return (
		<div className={cn('pixel-frame', className)}>
			<div className={cn('pixel-frame-panel', panelClassName)}>{children}</div>
		</div>
	);
}
