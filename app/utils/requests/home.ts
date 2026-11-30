import { get } from '~/utils/requests';
import type {
	PlayerListChartPoint,
	PlayerListChartPointRaw
} from '~/components/player-count-chart';

/** 服务器玩家数量采样（用于首页「服务器动态」曲线）。 */
export async function getPlayerListHistory(): Promise<
	{ data: PlayerListChartPoint[]; error: null } | { data: null; error: string }
> {
	const raw = await get<PlayerListChartPointRaw[]>('/samples/player-list-history');
	if (raw.error !== null) return raw;
	return {
		data: raw.data.map(d => ({
			time: d.time,
			playerNames: d.playerNames === '' ? [] : d.playerNames.split(',')
		})),
		error: null
	};
}
