import { useCallback, useEffect, useRef, useState } from 'react';
import { connectStateSSE } from '~/utils/sse';
import type { StateSnapshot } from '~/types/StateSnapshot';

/** 把快照自带的 UpdatedAt 转成可比较的毫秒时间戳；无法解析时视为最早。 */
function snapshotUpdatedAt(snapshot: StateSnapshot<unknown>): number {
	const parsed = Date.parse(snapshot.UpdatedAt);
	return Number.isNaN(parsed) ? 0 : parsed;
}

export function useStateSSE<T>(path: string, snapshotEvent: string, updateEvent: string) {
	const [value, setValue] = useState<StateSnapshot<T> | null>(null);
	const valueRef = useRef<StateSnapshot<T> | null>(null);

	// SSE 推送与 REST 快照共用这一个入口：只接受不早于当前值的快照。
	// 刷新页面时 REST 与 SSE 会并发返回同一份状态，响应到达顺序不确定；
	// 若不做时间比较，较慢的旧快照可能把已经收到的较新状态覆盖回去。
	const applySnapshot = useCallback((next: StateSnapshot<T>) => {
		const current = valueRef.current;
		if (current && snapshotUpdatedAt(next) < snapshotUpdatedAt(current)) return;
		valueRef.current = next;
		setValue(next);
	}, []);

	useEffect(() => {
		let mounted = true;
		const abortSSE = connectStateSSE<T>(path, snapshotEvent, updateEvent, {
			onSnapshot(data) {
				if (!mounted) return;
				applySnapshot(data);
			},
			onUpdate(data) {
				if (!mounted) return;
				applySnapshot(data);
			},
			onError(err) {
				console.error('State SSE error:', err);
			}
		});

		return () => {
			mounted = false;
			abortSSE();
		};
	}, [path, snapshotEvent, updateEvent, applySnapshot]);

	return { value, valueRef, applySnapshot };
}
