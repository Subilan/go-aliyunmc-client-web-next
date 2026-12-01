import type { GameStats } from '~/utils/requests/game';

/** 将所有以 `_cm` 结尾的移动距离统计（潜行、疾跑、飞行等）换算为总移动格数。 */
export function getTotalMoveDistance(stats: GameStats['stats']): number {
	const custom = stats?.['minecraft:custom'];
	if (!custom) return 0;
	let total = 0;
	for (const key of Object.keys(custom)) {
		if (key.endsWith('_cm')) total += custom[key];
	}
	return total;
}

/** 游玩时长（游戏刻）格式化为小时。 */
export function formatPlaytime(playtime: number): string {
	return playtime > 0 ? `${(playtime / 20 / 3600).toFixed(1)}h` : '—';
}

/** 移动距离（厘米）格式化为格数。 */
export function formatMoveDistance(stats: GameStats['stats']): string {
	return `${(getTotalMoveDistance(stats) / 100).toFixed(0)} 格`;
}