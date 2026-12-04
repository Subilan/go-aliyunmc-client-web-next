import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AdvancementEntry } from '~/utils/requests/game';
import { useMcTranslate } from '~/hooks/useMcTranslate';
import { Times } from '~/utils/times';
import { PixelFrame } from '~/components/game-statistics/pixel-frame';

export const gifAdvancements = new Set([
	'minecraft:adventure/avoid_vibration',
	'minecraft:end/respawn_dragon',
	'minecraft:nether/summon_wither',
	'minecraft:story/enchant_item'
]);

export function advancementIconPath(resourceLocation: string): string {
	const ext = gifAdvancements.has(resourceLocation) ? 'gif' : 'png';
	const name = resourceLocation.replace('minecraft:', '').replace('/', '~');
	return `/advancement_icons/${name}.${ext}`;
}

function useIsMobile() {
	const [isMobile, setIsMobile] = useState(false);
	useEffect(() => {
		const mq = window.matchMedia('(max-width: 767px)');
		setIsMobile(mq.matches);
		const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
		mq.addEventListener('change', handler);
		return () => mq.removeEventListener('change', handler);
	}, []);
	return isMobile;
}

export function AdvancementItem({ a, completed }: { a: AdvancementEntry; completed: boolean }) {
	const hasProgress = Object.keys(a.criteria).length > 0;
	const translate = useMcTranslate();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [detailMounted, setDetailMounted] = useState(false);
	const closeTimerRef = useRef<number | null>(null);
	const isMobile = useIsMobile();

	const openDetail = () => {
		if (closeTimerRef.current !== null) {
			window.clearTimeout(closeTimerRef.current);
			closeTimerRef.current = null;
		}
		setDetailMounted(true);
		setDialogOpen(true);
	};

	const closeDetail = () => {
		if (!detailMounted) return;
		setDialogOpen(false);
		if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
		closeTimerRef.current = window.setTimeout(() => {
			setDetailMounted(false);
			closeTimerRef.current = null;
		}, 180);
	};

	useEffect(() => {
		if (!dialogOpen) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') closeDetail();
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
		// closeDetail reads detailMounted from the render that opened the detail.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [dialogOpen]);

	useEffect(
		() => () => {
			if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
		},
		[]
	);

	let background = '/advancement_icons/advbg-progress';
	if (a.isChallenge) background = '/advancement_icons/advbg-challenge';
	if (a.isGoal) background = '/advancement_icons/advbg-goal';
	if (completed) background += '-completed';
	background += '.png';

	const iconElement = (
		<div className="relative z-10 flex size-12 shrink-0 items-center justify-center">
			<img src={background} draggable={false} alt="" className="absolute inset-0 size-full" />
			<img
				draggable={false}
				src={advancementIconPath(a.resourceLocation)}
				alt={a.chineseName}
				className={`relative z-10 size-[30px] ${completed ? '' : 'grayscale'}`}
				loading="lazy"
				style={{ imageRendering: 'pixelated' }}
			/>
			{!completed && hasProgress && (
				<div className="absolute right-0 top-0 z-20 size-2.5 rounded-full bg-accent" />
			)}
		</div>
	);

	const tooltipContent = (
		<PixelFrame
			className="min-w-[180px] max-w-xs bg-neutral-400 font-minecraft-sc text-white"
			panelClassName="bg-black"
		>
			<div
				className="flex h-[30px] items-center"
				style={{
					backgroundColor: completed ? 'rgb(170, 126, 16)' : 'rgb(198,198,198)'
				}}
			>
				<div className="w-12 shrink-0" />
				<span className="pr-3 pl-2 text-sm font-bold whitespace-nowrap text-shadow-black text-shadow-2xs">
					{a.chineseName}
				</span>
			</div>
			<div className="px-3 pt-3 pb-2 text-sm leading-relaxed text-neutral-300">
				{a.chineseDescription}
			</div>
			{hasProgress && (
				<div className="space-y-0.5 border-t border-neutral-700 px-3 pt-2 pb-2 text-xs text-neutral-400">
					<div className="mb-2 text-neutral-300">{completed ? '已完成的条件' : '进度'}</div>
					{Object.entries(a.criteria).map(([key, time]) => (
						<div key={key} className="truncate" title={time}>
							{translate(key)} — {Times.formatFromNow(time)}
						</div>
					))}
				</div>
			)}
		</PixelFrame>
	);

	const details = (
		<PixelFrame
			className="min-w-[220px] max-w-xs bg-neutral-400 font-minecraft-sc text-white"
			panelClassName="bg-neutral-950"
		>
			<div
				className="px-3 py-1.5 text-center text-sm font-bold text-shadow-black text-shadow-2xs"
				style={{ backgroundColor: completed ? 'rgb(170, 126, 16)' : 'rgb(120,120,120)' }}
			>
				{a.chineseName}
			</div>
			<div className="px-3 py-3 text-sm leading-relaxed text-neutral-300">
				{a.chineseDescription}
			</div>
			{hasProgress && (
				<div className="space-y-1 border-t border-neutral-700 px-3 py-2 text-xs text-neutral-400">
					<div className="mb-1.5 text-neutral-300">{completed ? '已完成的条件' : '进度'}</div>
					{Object.entries(a.criteria).map(([key, time]) => (
						<div key={key} className="truncate" title={time}>
							{translate(key)} — {Times.formatFromNow(time)}
						</div>
					))}
				</div>
			)}
		</PixelFrame>
	);

	return (
		<>
			<div className="group/item relative flex cursor-default justify-center p-1.5 md:hover:z-20">
				<div className="relative">
					<div className="pixel-frame-shadow pointer-events-none absolute left-[-7.5px] top-[6px] z-10 hidden origin-top-left scale-95 opacity-0 transition-all duration-200 ease-out group-hover/item:pointer-events-auto group-hover/item:scale-100 group-hover/item:opacity-100 md:block">
						{tooltipContent}
					</div>
					<button
						type="button"
						aria-label={a.chineseName}
						className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent"
						onClick={() => {
							if (isMobile) openDetail();
						}}
					>
						{iconElement}
					</button>
				</div>
			</div>

			{isMobile &&
				detailMounted &&
				createPortal(
					<div
						role="dialog"
						aria-modal="true"
						aria-label={a.chineseName}
						className="fixed inset-0 z-[100000] flex items-center justify-center p-4"
						onClick={closeDetail}
					>
						<div
							aria-hidden="true"
							className="absolute inset-0 bg-black/50"
							style={{
								animation: dialogOpen
									? 'FadeIn .16s ease-out'
									: 'FadeOut .16s ease-out forwards'
							}}
						/>
						<div
							className="relative z-10 flex w-full max-w-xs flex-col items-center gap-8"
							onClick={e => e.stopPropagation()}
							style={{
								animation: dialogOpen
									? 'overlay-zoom-in .18s cubic-bezier(0.2, 0, 0, 1)'
									: 'overlay-zoom-out .18s cubic-bezier(0.2, 0, 0, 1) forwards'
							}}
						>
							<div className="scale-125">{iconElement}</div>
							<div className="pixel-frame-shadow-dialog w-full">{details}</div>
						</div>
					</div>,
					document.body
				)}
		</>
	);
}