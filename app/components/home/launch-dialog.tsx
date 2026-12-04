import { useEffect, useRef } from 'react';
import { Button, Spinner } from '@heroui/react';
import {
	CheckCircle2Icon,
	PlayIcon,
	XCircleIcon
} from 'lucide-react';
import Dialog from '~/components/dialog';
import type { Instance } from '~/types/Instance';

export type LaunchMode = 'oneclick' | 'start_server' | 'deploy' | 'start_instance';

interface LaunchDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	mode: LaunchMode;
	instance: Instance | null;
	hasTask: boolean;
	outputs: { step: number; output: string }[];
	status: string | null;
	done: boolean;
	/** 整段启动流程的百分比；null 表示后端未提供总步数。 */
	percent: number | null;
	/** 部署完成、启动服务器任务尚未创建的交接期：仍属于启动流程。 */
	handoff: boolean;
	error: string | null;
	launching: boolean;
	onConfirm: () => void;
}

function currentStepTitle(outputs: { output: string }[]): string | null {
	for (let i = outputs.length - 1; i >= 0; i--) {
		const line = outputs[i].output;
		const phase = line.match(/\[oneclick_start_game\] 阶段 \d+\/\d+：(.*)$/);
		if (phase) return phase[1].trim();
		const step = line.match(/\[deploy\] 执行步骤 \d+\/\d+「(.*)」/);
		if (step) return step[1].trim();
	}
	return null;
}

function isStepAnnouncement(line: string) {
	return /^\[[a-z_]+\] (?:阶段 \d+\/\d+|执行步骤 \d+\/\d+)/.test(line);
}

function StatusIndicator(props: {
	outputs: { output: string }[];
	done: boolean;
	handoff: boolean;
	error: string | null;
	status: string | null;
	percent: number | null;
}) {
	const percent = props.percent === null ? null : `${props.percent}%`;

	if (props.error) {
		return (
			<span className="flex items-center gap-2 text-sm font-medium text-danger">
				<XCircleIcon className="size-4" />
				启动失败
			</span>
		);
	}
	// 上一个任务（部署）已完成，但整段启动还没结束，不能显示「启动完成」。
	if (props.handoff) {
		return (
			<span className="flex items-center gap-2 text-sm font-medium">
				<Spinner size="sm" color="accent" aria-label="正在启动服务器" />
				正在启动服务器…
				{percent !== null && <span className="tabular-nums">{percent}</span>}
			</span>
		);
	}
	if (props.done) {
		return (
			<span className="flex items-center gap-2 text-sm font-medium text-success">
				<CheckCircle2Icon className="size-4" />
				启动完成
				{percent !== null && <span className="tabular-nums">{percent}</span>}
			</span>
		);
	}
	return (
		<span className="flex items-center gap-2 text-sm font-medium">
			<Spinner size="sm" color="accent" aria-label="正在启动" />
			{currentStepTitle(props.outputs) ??
				(props.status === 'created' ? '排队中' : '准备中')}
			{percent !== null && <span className="tabular-nums">{percent}</span>}
		</span>
	);
}

function OutputPanel({ outputs }: { outputs: { output: string }[] }) {
	const scrollRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		scrollRef.current?.scrollIntoView({ block: 'end' });
	}, [outputs.length]);

	return (
		<div className="max-h-[42vh] overflow-y-auto rounded-xl border border-border bg-surface-secondary">
			<div className="px-4 py-3">
				{outputs.length === 0 ? (
					<span className="font-mono text-xs text-muted">等待输出…</span>
				) : (
					<div className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed">
						{outputs.map((o, i) => (
							<div
								key={i}
								className={
									isStepAnnouncement(o.output)
										? 'mt-3 font-semibold text-foreground first:mt-0'
										: 'text-muted'
								}
							>
								{o.output}
							</div>
						))}
					</div>
				)}
				<div ref={scrollRef} />
			</div>
		</div>
	);
}

function modeCopy(mode: LaunchMode, instance: Instance | null) {
	switch (mode) {
		case 'oneclick':
			return {
				title: '启动游戏',
				body: '将开始启动游戏。整个过程通常需要几分钟，启动完成后即可进入游戏。',
				button: '启动游戏'
			};
		case 'deploy':
			return {
				title: '准备服务器环境',
				body: '当前实例还没有完成部署。我们会先部署服务端环境，然后自动启动服务器。',
				button: '部署并启动'
			};
		case 'start_server':
			return {
				title: '启动服务器',
				body: '实例已经就绪。点击下方按钮启动 Minecraft 服务端，完成后你就可以进入服务器了。',
				button: '启动服务器'
			};
		case 'start_instance':
			return {
				title: '开启实例',
				body: `实例 ${instance?.instanceId ?? ''} 当前处于关闭状态。需要先开启云服务器实例，等它运行后再启动游戏。`,
				button: '开启实例'
			};
	}
}

export default function LaunchDialog(props: LaunchDialogProps) {
	const copy = modeCopy(props.mode, props.instance);
	const showProgress = props.hasTask;

	return (
		<Dialog
			open={props.open}
			onOpenChange={props.onOpenChange}
			title={showProgress ? '启动进度' : copy.title}
			size="lg"
			footer={
				!showProgress ? (
					<>
						<Button variant="tertiary" onPress={() => props.onOpenChange(false)}>
							取消
						</Button>
						<Button onPress={props.onConfirm} isPending={props.launching}>
							{!props.launching && <PlayIcon className="size-4" />}
							{copy.button}
						</Button>
					</>
				) : (
					<Button variant="secondary" onPress={() => props.onOpenChange(false)}>
						{props.done && !props.handoff ? '完成' : '在后台继续'}
					</Button>
				)
			}
		>
			<div className="space-y-4">
				{!showProgress ? (
					<>
						<p className="text-sm leading-relaxed text-muted">{copy.body}</p>
						{props.instance && (
							<div className="grid grid-cols-2 gap-2.5 text-sm">
								<div className="rounded-xl bg-surface-secondary px-3.5 py-3">
									<div className="text-[11px] uppercase tracking-wider text-muted">
										实例
									</div>
									<div className="mt-1 truncate font-mono text-xs">
										{props.instance.instanceId}
									</div>
								</div>
								<div className="rounded-xl bg-surface-secondary px-3.5 py-3">
									<div className="text-[11px] uppercase tracking-wider text-muted">
										规格
									</div>
									<div className="mt-1 truncate text-xs font-medium">
										{props.instance.instanceType || '—'}
									</div>
								</div>
							</div>
						)}
					</>
				) : (
					<>
						<StatusIndicator
							outputs={props.outputs}
							done={props.done}
							handoff={props.handoff}
							error={props.error}
							status={props.status}
							percent={props.percent}
						/>
						<OutputPanel outputs={props.outputs} />
						{props.error && (
							<pre className="max-h-36 overflow-y-auto whitespace-pre-wrap break-all rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger-soft-foreground">
								{props.error}
							</pre>
						)}
					</>
				)}
			</div>
		</Dialog>
	);
}
