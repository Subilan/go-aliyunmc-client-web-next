import { get, post } from '~/utils/requests';
import type { Instance } from '~/types/Instance';
import type { SpotInterruptionState } from '~/types/SpotInterruption';
import type { StateSnapshot } from '~/types/StateSnapshot';

export function getActiveInstance() {
	return get<Instance>('/instance/active');
}

export function startInstance() {
	return post('/instance/start', {});
}

export function getSpotInterruption() {
	return get<StateSnapshot<SpotInterruptionState>>('/state/snapshot/spot-interruption');
}
