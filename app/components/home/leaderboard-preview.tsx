import { useRef } from 'react';
import MinecraftAvatar from '~/components/minecraft-avatar';
import { useFitCount } from '~/hooks/useFitCount';
import type { LeaderboardEntry } from '~/utils/requests/game';

const ROW_HEIGHT = 32;
const ROW_GAP = 6;
const MIN_ROWS = 3;
const MAX_ROWS = 8;

export default function LeaderboardPreview({ entries }: { entries: LeaderboardEntry[] }) {
	const viewportRef = useRef<HTMLDivElement>(null);
	const visibleCount = useFitCount(viewportRef, {
		itemHeight: ROW_HEIGHT,
		gap: ROW_GAP,
		min: MIN_ROWS,
		max: MAX_ROWS
	});

	return (
		<div ref={viewportRef} className="min-h-0 flex-1 overflow-hidden">
			<ol className="flex flex-col gap-1.5">
				{entries.slice(0, visibleCount).map((player, i) => (
					<li key={player.uuid} className="flex h-8 items-center gap-2 text-sm">
						<span className="w-5 text-xs font-medium text-muted">#{i + 1}</span>
						<MinecraftAvatar
							size="sm"
							className="size-6"
							player={player.uuid}
							alt={player.player_name}
							fallback={player.player_name.slice(0, 2)}
							fallbackClassName="text-[10px]"
						/>
						<span className="min-w-0 flex-1 truncate">{player.player_name}</span>
						<span className="shrink-0 text-xs font-medium tabular-nums">
							{(player.value / (3600 * 20)).toFixed(1)}h
						</span>
					</li>
				))}
			</ol>
		</div>
	);
}
