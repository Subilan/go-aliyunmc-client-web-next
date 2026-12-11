import { get } from '~/utils/requests';
import type { PlayerCountChartPoint } from '~/components/player-count-chart-types';

/** 服务器实时人数历史（内存，仅最近 3 小时；用于首页「服务器动态」曲线）。 */
export async function getPlayerCountRealtimeHistory(): Promise<
	{ data: PlayerCountChartPoint[]; error: null } | { data: null; error: string }
> {
	return get<PlayerCountChartPoint[]>('/samples/player-count-realtime-history');
}
