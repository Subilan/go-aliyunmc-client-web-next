import { type Ref } from 'react';
import { Skeleton, Spinner } from '@heroui/react';
import { RefreshCwIcon, WifiOffIcon } from 'lucide-react';
import LazyPlayerCountChart from '~/components/lazy-player-count-chart';
import { type PlayerCountChartPoint } from '~/components/player-count-chart-types';
import LoadingButton from '~/components/loading-button';
import type { Instance } from '~/types/Instance';

const toneDot: Record<string, string> = {
	success: 'bg-success',
	accent: 'bg-accent',
	warning: 'bg-warning',
	danger: 'bg-danger',
	default: 'bg-muted'
};

export interface ServerStatusPanelProps {
	status: { text: string; tone: string };
	online: boolean;
	playerCount: number;
	chartData: PlayerCountChartPoint[];
	loading: boolean;
	instance: Instance | null;
	instanceStatus: string;
	/** 刷新服务器与实例状态。 */
	onRefresh: () => void;
	/** 刷新进行中，按钮显示转圈并禁用。 */
	refreshing?: boolean;
	/** 卡片已离开欢迎卡片、独立并排显示时使用更高的投影。 */
	floating?: boolean;
	/** 卡片由首页浮层约束高度时填满浮层；内容顶部对齐。 */
	fill?: boolean;
	/** 卡片内部内容容器，供首页测量内容高度。 */
	contentRef?: Ref<HTMLDivElement>;
}

/**
 * 服务器状态卡片。桌面端由首页放进一个绝对定位的浮层里，可以在「欢迎卡片内部」
 * 和「与欢迎卡片并排」两种位置之间移动；移动端同样由浮层承载，改为在欢迎卡片
 * 内部与下方之间纵向移动。
 */
export default function ServerStatusPanel(props: ServerStatusPanelProps) {
	const { status, online, playerCount, chartData, loading, instance, instanceStatus } =
		props;

	return (
		<div
			className={
				'rounded-3xl border border-border/70 bg-surface/80 p-5 backdrop-blur-md transition-shadow duration-[560ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ' +
				(props.floating ? 'shadow-sm ' : 'shadow-xl ') +
				// 浮层高度随内容与缩放变化，先裁掉多出的部分，避免内容越出卡片。
				(props.fill ? 'flex h-full flex-col justify-start overflow-hidden' : '')
			}
		>
			<div ref={props.contentRef} className="shrink-0">
				<div className="flex items-center justify-between gap-3">
					<div className="flex min-w-0 items-center gap-2">
						{loading ? (
							<Skeleton className="h-5 w-24 rounded-md" />
						) : (
							<>
								{status.tone === 'accent' ? (
									<Spinner size="sm" color="accent" aria-label="正在启动" className="shrink-0" />
								) : (
									<span className={`size-2.5 shrink-0 rounded-full ${toneDot[status.tone]}`} />
								)}
								<span className="truncate text-sm font-medium">{status.text}</span>
							</>
						)}
					</div>
					<div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
						<LoadingButton
							size="sm"
							variant="tertiary"
							isIconOnly
							onPress={props.onRefresh}
							isDisabled={props.refreshing}
							isPending={props.refreshing}
							leadingIcon={<RefreshCwIcon className="size-4" />}
							aria-label="刷新状态，重新获取服务器与实例状态"
						/>
					</div>
				</div>

				{loading ? (
					<div className="mt-4">
						<Skeleton className="h-20 rounded-xl" />
					</div>
				) : online ? (
					<>
						<div className="mt-4 flex items-baseline gap-1.5">
							<span className="text-4xl font-semibold leading-none tabular-nums">
								{playerCount}
							</span>
							<span className="text-sm text-muted">名玩家正在冒险</span>
						</div>
						<div className="mt-3 -ml-3">
							<LazyPlayerCountChart data={chartData} height={140} />
						</div>
					</>
				) : (
					<div className="mt-4">
						<div className="flex items-start gap-3 rounded-xl bg-surface-secondary/80 p-4">
							<WifiOffIcon className="mt-0.5 size-5 shrink-0 text-muted" />
							<div>
								<div className="text-sm font-medium">服务器当前不在线</div>
								<p className="mt-1 text-xs leading-relaxed text-muted">
									{!instance
										? '暂无活跃实例'
										: instanceStatus === 'Stopped'
											? '实例当前已关闭'
											: !instance.isDeployed
												? '实例暂未部署'
												: '服务器未开启'}
								</p>
							</div>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
