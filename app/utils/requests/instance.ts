import { get, post, delResp } from '~/utils/requests';
import type { Instance } from '~/types/Instance';
import type { EcsCandidate } from '~/types/EcsCandidate';
import type { SpotInterruptionState } from '~/types/SpotInterruption';
import type { StateSnapshot } from '~/types/StateSnapshot';

export function getActiveInstance() {
	return get<Instance>('/instance/active');
}

export function startInstance() {
	return post<null>('/instance/start', {});
}

/** 删除当前活跃实例（会强制停止并释放 ECS）。 */
export function deleteActiveInstance() {
	return delResp<null>('/instance/active');
}

export function getCandidates() {
	return get<EcsCandidate[]>('/instance/candidates');
}

export function getBestCandidate() {
	return get<EcsCandidate>('/instance/best-candidate');
}

export function getSpotInterruption() {
	return get<StateSnapshot<SpotInterruptionState>>('/state/snapshot/spot-interruption');
}

/** 手动解除抢占式实例回收保护状态。 */
export function clearSpotInterruption() {
	return delResp<null>('/instance/spot-interruption');
}
