import { useEffect, useRef } from 'react';
import { Button } from '@heroui/react';
import { CheckCircle2Icon, Loader2Icon, XCircleIcon } from 'lucide-react';
import Dialog from '~/components/dialog';
import { useTaskSSE } from '~/hooks/useTaskSSE';

export interface TaskProgressDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	taskId: number | null;
	title?: string;
	/** 任务结束（成功或失败）时回调一次。error 为 null 表示成功。 */
	onFinished?: (error: string | null) => void;
}

function StatusLine(props: {
	status: string | null;
	done: boolean;
	error: string | null;
}) {
	if (props.error) {
		return (
			<span className="flex items-center gap-2 text-sm font-medium text-danger">
				<XCircleIcon className="size-4" />
				任务失败
			</span>
		);
	}
	if (props.done) {
		return (
			<span className="flex items-center gap-2 text-sm font-medium text-success">
				<CheckCircle2Icon className="size-4" />
				任务完成
			</span>
		);
	}
	return (
		<span className="flex items-center gap-2 text-sm font-medium">
			<Loader2Icon className="size-4 animate-spin text-accent" />
			{props.status === 'created' ? '排队中…' : '执行中…'}
		</span>
	);
}

/**
 * 管理端通用的任务进度弹窗。用于部署、备份、归档、启动服务器等
 * 一次性运维任务，复用任务输出 SSE。
 */
export default function TaskProgressDialog(props: TaskProgressDialogProps) {
	const task = useTaskSSE(props.open ? props.taskId : null);
	const bottomRef = useRef<HTMLDivElement>(null);
	const finishedRef = useRef<number | null>(null);
	const onFinishedRef = useRef(props.onFinished);
	onFinishedRef.current = props.onFinished;

	useEffect(() => {
		if (!props.open || props.taskId === null || !task.done) return;
		if (finishedRef.current === props.taskId) return;
		finishedRef.current = props.taskId;
		onFinishedRef.current?.(task.error);
	}, [props.open, props.taskId, task.done, task.error]);

	useEffect(() => {
		bottomRef.current?.scrollIntoView({ block: 'end' });
	}, [task.outputs.length]);

	return (
		<Dialog
			open={props.open}
			onOpenChange={props.onOpenChange}
			title={props.title ?? '任务进度'}
			size="lg"
			footer={
				<Button variant="secondary" onPress={() => props.onOpenChange(false)}>
					{task.done ? '完成' : '在后台继续'}
				</Button>
			}
		>
			<div className="space-y-4">
				<div className="flex items-center justify-between gap-3">
					<StatusLine status={task.status} done={task.done} error={task.error} />
					{props.taskId !== null && (
						<span className="text-xs text-muted">任务 #{props.taskId}</span>
					)}
				</div>

				<div className="max-h-[45vh] overflow-y-auto rounded-xl border border-border bg-surface-secondary">
					<div className="px-4 py-3">
						{task.outputs.length === 0 ? (
							<span className="font-mono text-xs text-muted">等待输出…</span>
						) : (
							<div className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed">
								{task.outputs.map((output, index) => (
									<div key={index} className="text-muted">
										{output.output}
									</div>
								))}
							</div>
						)}
						<div ref={bottomRef} />
					</div>
				</div>

				{task.error && (
					<pre className="max-h-40 overflow-y-auto whitespace-pre-wrap break-all rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger-soft-foreground">
						{task.error}
					</pre>
				)}
			</div>
		</Dialog>
	);
}
