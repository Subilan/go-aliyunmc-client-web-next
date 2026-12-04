import type { LaunchMode } from '~/components/home/launch-dialog';
import type { Instance } from '~/types/Instance';

// 首页主卡片只从三组事实推导：启动任务、实例、服务器。
// 不再维护“正在启动 / 正在同步”等额外状态，展示结果由事实组合决定。
export type LaunchFact = 'idle' | 'running' | 'handoff' | 'settling';
export type InstanceFact = 'absent' | 'stopped' | 'starting' | 'running';

export type HomeView =
	| { kind: 'unbound' }
	| { kind: 'online'; hasAddress: boolean }
	| { kind: 'launching' }
	| { kind: 'waiting'; stopping: boolean }
	| { kind: 'ready'; mode: LaunchMode }
	| { kind: 'problem' };

export function instanceFactOf(
	instance: Instance | null,
	status: string | null
): InstanceFact {
	if (!instance) return 'absent';
	if (status === 'Stopped') return 'stopped';
	if (status === 'Starting' || status === 'Pending' || status === 'Stopping')
		return 'starting';
	return 'running';
}

export function launchModeFor(instance: InstanceFact, deployed: boolean): LaunchMode {
	if (instance === 'absent') return 'oneclick';
	if (instance === 'stopped') return 'start_instance';
	return deployed ? 'start_server' : 'deploy';
}

export function deriveHomeView(facts: {
	unbound: boolean;
	launch: LaunchFact;
	instance: InstanceFact;
	instanceStopping: boolean;
	deployed: boolean;
	hasAddress: boolean;
	online: boolean;
	spotActive: boolean;
}): HomeView {
	// 未绑定游戏账号时其他操作都不可用，优先引导绑定。
	if (facts.unbound) return { kind: 'unbound' };
	// 服务器在线是玩家可以进入游戏的最终事实；任务是否还在收尾不影响问候。
	if (facts.online) return { kind: 'online', hasAddress: facts.hasAddress };
	// 任务、部署交接、任务结束后的状态同步窗口都算启动中。
	if (facts.launch !== 'idle') return { kind: 'launching' };
	// 抢占回收保护期由页面顶部的 Alert 解释，主卡片只保留反馈入口。
	if (facts.spotActive) return { kind: 'problem' };
	// 有实例却没有地址时部署和启动都无法执行。
	if (facts.instance !== 'absent' && !facts.hasAddress) return { kind: 'problem' };
	// 实例正在启停：没有可执行动作，等状态推进。
	if (facts.instance === 'starting')
		return { kind: 'waiting', stopping: facts.instanceStopping };
	// 其余“无任务 + 服务器离线”都可启动，实例状态只决定启动模式。
	return { kind: 'ready', mode: launchModeFor(facts.instance, facts.deployed) };
}

export function heroTitle(view: HomeView): string {
	switch (view.kind) {
		case 'unbound':
			return '还剩最后一步';
		case 'online':
			return '欢迎回来';
		case 'ready':
			return '随时准备开始';
		case 'problem':
			return '似乎出了些问题';
		case 'launching':
			return '启动中，稍后见';
		case 'waiting':
			return view.stopping ? '实例关闭中，稍后见' : '启动中，稍后见';
	}
}
