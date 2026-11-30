import { type Ref } from 'react';
import { Button, Skeleton } from '@heroui/react';
import { CopyIcon, LoaderCircleIcon, RefreshCwIcon, UsersIcon, WifiOffIcon } from 'lucide-react';
import PlayerCountChart, { type PlayerListChartPoint } from '~/components/player-count-chart';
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
	chartData: PlayerListChartPoint[];
	loading: boolean;
	instance: Instance | null;
	instanceStatus: string;
	/** 复制服务器地址，仅在在线状态下展示该操作。 */
	onCopy: () => void;
	/** 打开运行状态弹窗。 */
	onOpenRunning: () => void;
	/** 无可用地址时禁用复制按钮。 */
	copyDisabled?: boolean;
	/** 刷新服务器与实例状态。 */
	onRefresh: () => void;
	/** 刷新进行中，按钮显示转圈并禁用。 */
	refreshing?: boolean;
	/** 启动任务进行中，在卡片右上角显示「启动进度」按钮。 */
	launching?: boolean;
	/** 打开启动进度弹窗。 */
	onOpenLaunchProgress?: () => void;
	/** 卡片已离开欢迎卡片、独立并排显示时使用更高的投影。 */
	floating?: boolean;
	/** 卡片由首页浮层约束高度时填满浮层；内容顶部对齐。 */
	fill?: boolean;
	/** 卡片内部内容容器，供首页测量内容高度。 */
	contentRef?: Ref<HTMLDivElement>;
}

/**
 * 服务器状态卡片。桌面端由首页放进一个绝对定位的浮层里，可以在「欢迎卡片内部」
 * 和「与欢迎卡片并排」两种位置之间移动；移动端则仍嵌套在欢迎卡片中。
 */
export default function ServerStatusPanel(props: ServerStatusPanelProps) {
	const { status, online, playerCount, chartData, loading, instance, instanceStatus } =
		props;

	return (
		<div
			className={
				'rounded-2xl border border-border/70 bg-surface/80 p-5 backdrop-blur-md transition-shadow duration-[560ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ' +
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
								<span className={`size-2.5 shrink-0 rounded-full ${toneDot[status.tone]}`} />
								<span className="truncate text-sm font-medium">{status.text}</span>
							</>
						)}
					</div>
					<div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
						{props.launching && (
							<Button
								size="sm"
								variant="secondary"
								onPress={props.onOpenLaunchProgress}
								className="whitespace-nowrap"
							>
								<LoaderCircleIcon className="size-3.5 animate-spin" />
								启动进度
							</Button>
						)}
						{online && (
							<>
								<Button
									size="sm"
									variant="tertiary"
									onPress={props.onCopy}
									isDisabled={props.copyDisabled}
									className="whitespace-nowrap"
								>
									<CopyIcon className="size-3.5" />
									复制 IP 地址
								</Button>
								<Button
									size="sm"
									variant="tertiary"
									onPress={props.onOpenRunning}
									className="whitespace-nowrap"
								>
									<UsersIcon className="size-3.5" />
									运行状态
								</Button>
							</>
						)}
						<Button
							size="sm"
							variant="tertiary"
							isIconOnly
							onPress={props.onRefresh}
							isDisabled={props.refreshing}
							aria-label="刷新状态，重新获取服务器与实例状态"
						>
							<RefreshCwIcon className={props.refreshing ? 'size-4 animate-spin' : 'size-4'} />
						</Button>
					</div>
				</div>

				{loading ? (
					<div className="mt-4">
						<Skeleton className="h-[112px] rounded-xl" />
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
							<PlayerCountChart data={chartData} height={140} />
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
										? '还没有活跃实例。点击「启动游戏」，我们会自动创建并部署服务器。'
										: instanceStatus === 'Stopped'
											? '实例当前已关闭。点击「启动游戏」会先开启云服务器实例，就绪后再次点击即可启动游戏。'
											: !instance.isDeployed
												? '实例已存在，但服务端环境尚未部署。点击「启动游戏」会自动部署并启动。'
												: '实例已经就绪，但 Minecraft 服务端尚未运行。点击「启动游戏」即可启动。'}
								</p>
							</div>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}