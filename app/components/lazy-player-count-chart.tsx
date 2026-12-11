import { lazy, Suspense } from 'react';
import { Skeleton } from '@heroui/react';

import type { PlayerCountChartPoint } from '~/components/player-count-chart-types';
import { useTheme } from '~/contexts/theme';

const PlayerCountChart = lazy(() => import('~/components/player-count-chart'));

interface LazyPlayerCountChartProps {
	data: PlayerCountChartPoint[];
	height?: number;
}

/**
 * ECharts 只在服务器在线、图表真正需要出现时下载。骨架固定为图表高度，
 * 因此动态 chunk 到达前后不会改变状态卡片或首页浮层的测量尺寸。
 */
export default function LazyPlayerCountChart({
	data,
	height = 150
}: LazyPlayerCountChartProps) {
	const { isDark } = useTheme();

	return (
		<Suspense
			fallback={
				<Skeleton
					aria-label="正在加载玩家数量图"
					className="rounded-xl"
					style={{ height, width: '100%' }}
				/>
			}
		>
			<PlayerCountChart data={data} height={height} isDark={isDark} />
		</Suspense>
	);
}
