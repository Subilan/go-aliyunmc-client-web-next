export type ServerCountdownStatus = 'inactive' | 'running' | 'paused' | 'finalizing';

/**
 * 关服倒计时状态。对应后端 `/monitor/auto-archive-idle`。
 */
export interface ServerCountdownState {
	/** 服务端是否启用了自动归档倒计时功能。 */
	enabled: boolean;
	status: ServerCountdownStatus;
	/** 距离关服的剩余秒数。 */
	remaining_seconds: number;
	/** 配置的默认倒计时秒数。 */
	configured_seconds: number;
	/** 当前空服周期已经持续的秒数（含暂停期间）。 */
	idle_seconds: number;
	/** 当前是否存在活跃实例，决定倒计时能否启动。 */
	has_active_instance: boolean;
}
