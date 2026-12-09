import { useCallback, useEffect, useRef, useState } from 'react';
import { connectStateSSE } from '~/utils/sse';
import type { ServerStatus } from '~/types/ServerStatus';
import type { SpotInterruptionState } from '~/types/SpotInterruption';
import type { StateSnapshot } from '~/types/StateSnapshot';

/** 把快照自带的 UpdatedAt 转成可比较的毫秒时间戳；无法解析时视为最早。 */
function snapshotUpdatedAt(snapshot: StateSnapshot<unknown>): number {
	const parsed = Date.parse(snapshot.UpdatedAt);
	return Number.isNaN(parsed) ? 0 : parsed;
}

function useSnapshotState<T>() {
	const [value, setValue] = useState<StateSnapshot<T> | null>(null);
	const valueRef = useRef<StateSnapshot<T> | null>(null);

	// REST 快照与 SSE 推送共用同一个入口，避免较慢的旧响应覆盖新状态。
	const applySnapshot = useCallback((next: StateSnapshot<T>) => {
		const current = valueRef.current;
		if (current && snapshotUpdatedAt(next) < snapshotUpdatedAt(current)) return;
		valueRef.current = next;
		setValue(next);
	}, []);

	return { value, valueRef, applySnapshot };
}

/**
 * lab 状态统一走一条 SSE 连接，避免多个长连接占满浏览器同源连接池。
 * 返回的快照入口可供 REST 刷新结果注入，并统一按 UpdatedAt 合并。
 */
export function useLabStateSSE() {
	const server = useSnapshotState<ServerStatus>();
	const instance = useSnapshotState<string>();
	const spot = useSnapshotState<SpotInterruptionState>();

	const applyServerSnapshot = server.applySnapshot;
	const applyInstanceSnapshot = instance.applySnapshot;
	const applySpotSnapshot = spot.applySnapshot;

	useEffect(() => {
		let mounted = true;
		const abortSSE = connectStateSSE({
			onEvent(event, data) {
				if (!mounted || (!event.endsWith('_snapshot') && !event.endsWith('_update'))) return;
				const snapshot = data as StateSnapshot<unknown>;

				if (event.startsWith('server_status_')) {
					applyServerSnapshot(snapshot as StateSnapshot<ServerStatus>);
				} else if (event.startsWith('instance_status_')) {
					applyInstanceSnapshot(snapshot as StateSnapshot<string>);
				} else if (event.startsWith('spot_interruption_')) {
					applySpotSnapshot(snapshot as StateSnapshot<SpotInterruptionState>);
				}
			},
			onError(err) {
				console.error('State SSE error:', err);
			}
		});

		return () => {
			mounted = false;
			abortSSE();
		};
	}, [applyServerSnapshot, applyInstanceSnapshot, applySpotSnapshot]);

	return { server, instance, spot };
}
