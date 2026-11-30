import { useEffect, useState } from 'react';
import type { AdvancementEntry } from '~/utils/requests/game';
import { useMcTranslate } from '~/hooks/useMcTranslate';
import { Times } from '~/utils/times';
import Dialog from '~/components/dialog';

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
	const isMobile = useIsMobile();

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

	const details = (
		<div className="min-w-[220px] max-w-xs overflow-hidden rounded-xl border border-neutral-300 bg-neutral-950 text-white shadow-xl">
			<div
				className="px-3 py-1.5 text-center text-sm font-bold"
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
		</div>
	);

	return (
		<>
			<div className="group/item relative flex justify-center p-1.5 md:hover:z-20">
				<div className="relative">
					<div className="pointer-events-none absolute left-[-7px] top-[6px] z-10 hidden scale-95 opacity-0 transition-all duration-150 ease-out group-hover/item:pointer-events-auto group-hover/item:scale-100 group-hover/item:opacity-100 md:block">
						{details}
					</div>
					<button
						type="button"
						aria-label={a.chineseName}
						className="rounded-lg outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-accent"
						onClick={() => {
							if (isMobile) setDialogOpen(true);
						}}
					>
						{iconElement}
					</button>
				</div>
			</div>

			<Dialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				title={a.chineseName}
				size="sm"
			>
				<div className="flex flex-col items-center gap-5">
					<div className="scale-125">{iconElement}</div>
					<div className="w-full">{details}</div>
				</div>
			</Dialog>
		</>
	);
}