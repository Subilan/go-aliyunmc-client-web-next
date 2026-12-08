import { useEffect, useState } from 'react';
import { getTask } from '~/utils/requests/task';
import { connectTaskSSE } from '~/utils/sse';

interface TaskOutput {
	step: number;
	output: string;
}

interface TaskSnapshot {
	id: number | null;
	outputs: TaskOutput[];
	status: string | null;
	done: boolean;
	error: string | null;
	/** 当前任务输出到的 step，配合触发时拿到的静态总步数计算进度。 */
	step: number;
	/** 首次任务快照（GET /task/:id）尚未返回：此时 step 只是占位 0，不是真实进度。 */
	loading: boolean;
}

const EMPTY_OUTPUTS: TaskOutput[] = [];

function emptySnapshot(id: number | null): TaskSnapshot {
	return {
		id,
		outputs: EMPTY_OUTPUTS,
		status: null,
		done: false,
		error: null,
		step: 0,
		loading: id !== null
	};
}

export function useTaskSSE(taskId: number | null) {
	// 状态与任务 id 绑定：切换任务时，旧任务的 done/error 不能作为新任务的结果暴露出去。
	const [state, setState] = useState<TaskSnapshot>(() => emptySnapshot(taskId));

	useEffect(() => {
		const id = taskId;
		setState(prev => (prev.id === id ? prev : emptySnapshot(id)));

		if (id === null) return;

		let abortSSE: (() => void) | null = null;
		let mounted = true;

		async function loadAndConnect() {
			const res = await getTask(id!);
			if (!mounted) return;
			// 任务已不存在或取数失败时也要给出结束状态，否则界面会一直停在“执行中”。
			if (res.error !== null || !res.data) {
				setState(prev =>
					prev.id === id
						? { ...prev, error: res.error ?? '无法获取任务状态', done: true, loading: false }
						: prev
				);
				return;
			}
			const task = res.data;

			if (task.status === 'success' || task.status === 'failed') {
				setState(prev =>
					prev.id === id
						? {
								...prev,
								status: task.status,
								outputs: task.output
									? task.output
											.split('\n')
											.filter(Boolean)
											.map(line => ({ step: task.step, output: line }))
									: [],
								done: true,
								step: task.step,
								error: task.status === 'failed' ? task.error : null,
								loading: false
							}
						: prev
				);
				return;
			}

			setState(prev =>
				prev.id === id
					? { ...prev, status: task.status, step: Math.max(prev.step, task.step), loading: false }
					: prev
			);

			// 带 Last-Event-ID: 0 连接，服务端会先回放已持久化输出再接实时事件。
			abortSSE = connectTaskSSE(
				id!,
				{
					onOutput(step, output) {
						if (!mounted) return;
						setState(prev =>
							prev.id === id
								? {
										...prev,
										// 取最大值：回放行与实时行可能乱序或重复。
										step: Math.max(prev.step, step),
										outputs: [...prev.outputs, { step, output }]
									}
								: prev
						);
					},
					onStatusChange(newStatus) {
						if (!mounted) return;
						setState(prev => (prev.id === id ? { ...prev, status: newStatus } : prev));
					},
					onDone(success, err) {
						if (!mounted) return;
						setState(prev =>
							prev.id === id
								? { ...prev, done: true, error: success ? prev.error : err, loading: false }
								: prev
						);
					},
					onError(err) {
						console.error('SSE error:', err);
					}
				},
				{ lastEventId: 0 }
			);
		}

		loadAndConnect();

		return () => {
			mounted = false;
			if (abortSSE) abortSSE();
		};
	}, [taskId]);

	// id 刚切换、重置 effect 还没执行时，也同步返回空快照，
	// 调用方不会在任务边界看到上一个任务的「已完成」。
	if (state.id !== taskId) {
		return {
			outputs: EMPTY_OUTPUTS,
			status: null,
			done: false,
			error: null,
			step: 0,
			loading: taskId !== null
		};
	}
	return state;
}