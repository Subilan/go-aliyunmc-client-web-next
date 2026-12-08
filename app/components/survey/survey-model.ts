import {
	MAX_TEXT_LENGTH_LIMIT,
	type SurveyAnswer,
	type SurveyFill,
	type SurveyOption,
	type SurveyQuestion,
	type SurveySubmissionCreated
} from '~/utils/requests/survey';
import { Times } from '~/utils/times';

/** 与后端 normalize_answers 的上限保持一致。 */
export const MAX_TEXT_ANSWER_RUNES = MAX_TEXT_LENGTH_LIMIT;
export const MAX_OTHER_TEXT_RUNES = 500;

export interface AnswerState {
	/** 已选中的选项 ID，按题目中的顺序排列。 */
	options: string[];
	/** 文本题的回答，或选中「其它」后的补充内容。 */
	text: string;
}

export type AnswerMap = Record<string, AnswerState>;

export function emptyAnswerMap(questions: SurveyQuestion[]): AnswerMap {
	const map: AnswerMap = {};
	for (const question of questions) map[question.id] = { options: [], text: '' };
	return map;
}

/** 多选题的互斥规则：选中互斥项时只保留它，选中其他项时去掉互斥项。 */
function applyMultipleSelection(
	options: SurveyOption[],
	previous: string[],
	next: string[]
): string[] {
	const exclusiveIDs = new Set(
		options.filter(option => option.exclusive).map(option => option.id)
	);
	const added = next.filter(id => !previous.includes(id));

	if (added.some(id => exclusiveIDs.has(id))) {
		return added.filter(id => exclusiveIDs.has(id));
	}
	if (added.length > 0) {
		return next.filter(id => !exclusiveIDs.has(id));
	}
	return next;
}

/**
 * 选项变化后的下一份答案：多选先过互斥规则，再按「其它」是否仍被选中
 * 决定保留还是清空补充文本。皮肤只需把被点选/取消的选项交给它。
 */
export function applyOptionsChange(
	question: SurveyQuestion,
	state: AnswerState,
	next: string[]
): AnswerState {
	const options = question.options ?? [];
	const selected =
		question.type === 'multiple'
			? applyMultipleSelection(options, state.options, next)
			: next;
	const keepsText = options.some(
		option => option.other && selected.includes(option.id)
	);
	return { options: selected, text: keepsText ? state.text : '' };
}

function selectedOptions(question: SurveyQuestion, state: AnswerState): SurveyOption[] {
	if (question.type === 'text') return [];
	const chosen = new Set(state.options);
	return (question.options ?? []).filter(option => chosen.has(option.id));
}

/** 按 Unicode 码点计数，与服务端的 rune 长度保持一致。 */
export function textAnswerLength(text: string): number {
	return Array.from(text).length;
}

/** 文本题输入框允许的最大长度；有正则时只保留系统硬上限。 */
export function textAnswerMaxLength(question: SurveyQuestion): number {
	return question.regex.trim()
		? MAX_TEXT_ANSWER_RUNES
		: Math.min(question.max_length, MAX_TEXT_ANSWER_RUNES);
}

/** 文本题的简短约束说明，供填写页提示填写者。 */
export function textConstraintHint(question: SurveyQuestion): string {
	if (question.min_length > 0 && question.max_length > 0) {
		return `${question.min_length}～${question.max_length} 个字符`;
	}
	if (question.min_length > 0) return `至少 ${question.min_length} 个字符`;
	return '';
}

/** 文本题约束校验；正则存在时优先应用正则，不再检查配置的长度范围。 */
export function textConstraintError(question: SurveyQuestion, text: string): string | null {
	const length = textAnswerLength(text);
	if (length > MAX_TEXT_ANSWER_RUNES) {
		return `回答不能超过 ${MAX_TEXT_ANSWER_RUNES} 个字符`;
	}

	if (question.regex.trim()) {
		let pattern: RegExp;
		try {
			pattern = new RegExp(question.regex);
		} catch {
			return '这道题的校验规则无效，请联系问卷发布者';
		}
		if (!pattern.test(text)) return '回答格式不符合要求';
		return null;
	}

	if (length < question.min_length) {
		return `回答不能少于 ${question.min_length} 个字符`;
	}
	if (length > question.max_length) {
		return `回答不能超过 ${question.max_length} 个字符`;
	}
	return null;
}

/** 单题即时校验：目前填写页对文本题提供失焦校验与错误态实时更新。 */
export function validateQuestionAnswer(
	question: SurveyQuestion,
	state: AnswerState
): string | null {
	if (question.type !== 'text') return null;

	const text = state.text.trim();
	if (!text) return question.required ? '这道题是必答题' : null;
	return textConstraintError(question, text);
}

export interface ValidationResult {
	valid: boolean;
	errors: Record<string, string>;
	answers: SurveyAnswer[];
}

/**
 * 按后端规则校验并构造提交答案：空答案丢弃、选填未答不发送、
 * 「其它」必须填文本、文本上限与必答题在客户端先拦一次。
 */
export function validateAnswers(
	questions: SurveyQuestion[],
	answers: AnswerMap
): ValidationResult {
	const errors: Record<string, string> = {};
	const payload: SurveyAnswer[] = [];

	for (const question of questions) {
		const state = answers[question.id] ?? { options: [], text: '' };
		const text = state.text.trim();
		const optionIDs = question.type === 'text' ? [] : state.options;
		const empty = optionIDs.length === 0 && text === '';

		if (empty) {
			if (question.required) errors[question.id] = '这道题是必答题';
			continue;
		}

		if (question.type === 'text') {
			const constraintError = textConstraintError(question, text);
			if (constraintError) {
				errors[question.id] = constraintError;
				continue;
			}
			payload.push({ question_id: question.id, text });
			continue;
		}

		const chosen = selectedOptions(question, state);
		const otherSelected = chosen.some(option => option.other);

		if (otherSelected) {
			if (!text) {
				errors[question.id] = '选择了「其它」，请填写补充内容';
				continue;
			}
			if (text.length > MAX_OTHER_TEXT_RUNES) {
				errors[question.id] = `「其它」内容不能超过 ${MAX_OTHER_TEXT_RUNES} 个字符`;
				continue;
			}
		}

		payload.push({
			question_id: question.id,
			option_ids: chosen.map(option => option.id),
			...(otherSelected ? { text } : {})
		});
	}

	return {
		valid: Object.keys(errors).length === 0,
		errors,
		answers: payload
	};
}

/** 已作答的题目数：选项或文本任一非空即算，供顶部进度使用。 */
export function countAnswered(questions: SurveyQuestion[], answers: AnswerMap): number {
	let answered = 0;
	for (const question of questions) {
		const state = answers[question.id];
		if (!state) continue;
		if (state.options.length > 0 || state.text.trim() !== '') answered++;
	}
	return answered;
}

export interface SurveyError {
	status: number;
	message: string;
}

export type SurveyErrorIntent = 'login' | 'closed' | 'missing' | 'retry';

/** 两种皮肤共用的加载失败文案；图标与按钮样式由各自的皮肤决定。 */
export function surveyErrorCopy(error: SurveyError | null): {
	title: string;
	description: string;
	intent: SurveyErrorIntent;
} {
	const status = error?.status ?? 0;

	if (status === 401) {
		return {
			title: '请先登录',
			description: '这份问卷仅限 Seatide 站内用户填写，登录后会回到本页继续填写。',
			intent: 'login'
		};
	}
	if (status === 403) {
		return {
			title: '问卷已停用',
			description: '发布者已经关闭了这份问卷，暂时无法填写。',
			intent: 'closed'
		};
	}
	if (status === 404) {
		return {
			title: '问卷不存在',
			description: '链接可能有误，或者问卷已被删除。',
			intent: 'missing'
		};
	}
	return {
		title: '无法加载问卷',
		description: error?.message ?? '请稍后重试。',
		intent: 'retry'
	};
}

/** 两种皮肤共用的提交结果文案。 */
export function surveyOutcomeCopy(
	fill: SurveyFill | null,
	created: SurveySubmissionCreated | null
): { title: string; description: string } {
	if (created) {
		return {
			title: '提交成功',
			description: `感谢填写，提交时间：${Times.formatDate(created.submitted_at)}。`
		};
	}
	return {
		title: '你已提交过这份问卷',
		description: fill
			? `每位填写者最多可提交 ${fill.max_submissions} 次，当前已达到上限。`
			: '当前已达到可提交次数上限。'
	};
}
