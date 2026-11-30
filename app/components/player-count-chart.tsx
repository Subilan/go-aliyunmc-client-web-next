import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import { useTheme } from '~/contexts/theme';

export interface PlayerListChartPointRaw {
	time: string;
	playerNames: string;
}

export interface PlayerListChartPoint {
	time: string;
	playerNames: string[];
}

export default function PlayerCountChart({
	data,
	height = 150
}: {
	data: PlayerListChartPoint[];
	height?: number;
}) {
	const { isDark } = useTheme();

	if (data.length === 0) {
		return (
			<div className="flex select-none items-center justify-center py-8 text-sm text-muted">
				暂无服务器动态
			</div>
		);
	}

	const axis = isDark ? '#8b98a8' : '#7b8798';
	const gridLine = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
	const accent = isDark ? '#67c6c9' : '#13868b';

	const formatClock = (t: string, withSeconds = false) => {
		const d = new Date(t);
		if (Number.isNaN(d.getTime())) return t;
		const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
		return withSeconds ? `${hhmm}:${String(d.getSeconds()).padStart(2, '0')}` : hhmm;
	};

	const option: EChartsOption = {
		animation: true,
		tooltip: {
			trigger: 'axis',
			// 卡片在高度动画期间会临时裁切内容，把 tooltip 限制在图表内避免被裁掉。
			confine: true,
			backgroundColor: isDark ? '#1f2a3a' : '#ffffff',
			borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)',
			borderWidth: 1,
			textStyle: { color: isDark ? '#e8eef5' : '#233245', fontSize: 12 },
			formatter: (params: unknown) => {
				const p = (params as { data: number; axisValue: string }[])[0];
				return `${formatClock(p.axisValue, true)}<br/>在线玩家: <b>${p.data}</b>`;
			}
		},
		grid: { top: 10, right: 12, bottom: data.length > 50 ? 40 : 24, left: 36 },
		xAxis: {
			type: 'category',
			data: data.map(d => d.time),
			axisLabel: {
				fontSize: 10,
				color: axis,
				interval: Math.max(0, Math.ceil(data.length / 6) - 1),
				formatter: (value: string) => formatClock(value)
			},
			axisTick: { show: false },
			axisLine: { lineStyle: { color: gridLine } }
		},
		yAxis: {
			type: 'value',
			min: 0,
			minInterval: 1,
			splitNumber: 3,
			axisLabel: { fontSize: 10, color: axis },
			splitLine: { lineStyle: { color: gridLine, type: 'dashed' } }
		},
		dataZoom:
			data.length > 50
				? [
						{
							type: 'slider',
							bottom: 0,
							height: 16,
							borderColor: 'transparent',
							backgroundColor: gridLine,
							fillerColor: `${accent}22`,
							handleStyle: { color: accent, borderColor: accent },
							showDetail: false,
							start: 0,
							end: 100
						}
					]
				: undefined,
		series: [
			{
				type: 'line',
				data: data.map(d => d.playerNames.length),
				smooth: true,
				symbol: data.length <= 30 ? 'circle' : 'none',
				symbolSize: 5,
				lineStyle: { color: accent, width: 2 },
				itemStyle: { color: accent },
				areaStyle: {
					color: {
						type: 'linear',
						x: 0,
						y: 0,
						x2: 0,
						y2: 1,
						colorStops: [
							{ offset: 0, color: `${accent}30` },
							{ offset: 1, color: `${accent}00` }
						]
					}
				}
			}
		]
	};

	return (
		<ReactECharts
			option={option}
			style={{ height, width: '100%' }}
			opts={{ renderer: 'svg' }}
			notMerge
		/>
	);
}