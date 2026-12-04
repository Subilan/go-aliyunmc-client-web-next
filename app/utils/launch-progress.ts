/** 启动流程百分比的计算输入。 */
export interface LaunchPercentArgs {
	/** 当前任务输出里的 step，是后端的单调递增步骤序号。 */
	step: number;
	/** 当前任务所属启动流程的总步数；0 表示后端没有声明。 */
	totalSteps: number;
	/** 当前任务之前已经完成的实际步数，来自上一个任务结束时的 step。 */
	baseSteps: number;
	/** 当前任务是否已结束。 */
	done: boolean;
	/** 当前任务结束后流程是否还有后续任务（deploy 之后还有 start_server）。 */
	hasFollowUpTask: boolean;
}

/**
 * 计算启动流程的百分比；返回 null 表示不显示百分比：缺少总步数，或流程已经完成。
 * 运行中封顶 99，结束态由文案直接表达「启动完成」，不再叠加数字。
 */
export function computeLaunchPercent(args: LaunchPercentArgs): number | null {
	if (!Number.isFinite(args.totalSteps) || args.totalSteps <= 0) return null;
	// 整段流程已经结束（后续没有任务）时，完成与否由文案表达，不再显示百分比。
	if (args.done && !args.hasFollowUpTask) return null;

	// 非法或负数的步数按 0 处理，保证百分比不会出现 NaN 或越界。
	const baseSteps = Number.isFinite(args.baseSteps) && args.baseSteps > 0 ? args.baseSteps : 0;
	const step = Number.isFinite(args.step) && args.step > 0 ? args.step : 0;
	const percent = Math.floor(((baseSteps + step) / (baseSteps + args.totalSteps)) * 100);
	return Math.min(99, Math.max(0, percent));
}
