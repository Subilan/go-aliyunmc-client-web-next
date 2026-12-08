import { Card, Checkbox, CheckboxGroup, Chip, Input, Radio, RadioGroup, TextArea, TextField } from '@heroui/react';
import type { ReactNode } from 'react';

import type { SurveyAnswer, SurveyOption, SurveyQuestion } from '~/utils/requests/survey';

/** 与后端 normalize_answers 的上限保持一致。 */
export const MAX_TEXT_ANSWER_RUNES = 5000;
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
export function applyMultipleSelection(
	options: SurveyOption[],
	previous: string[],
	next: string[]
): string[] {
	const exclusiveIDs = new Set(options.filter(option => option.exclusive).map(option => option.id));
	const added = next.filter(id => !previous.includes(id));

	if (added.some(id => exclusiveIDs.has(id))) {
		return added.filter(id => exclusiveIDs.has(id));
	}
	if (added.length > 0) {
		return next.filter(id => !exclusiveIDs.has(id));
	}
	return next;
}

export function selectedOptions(question: SurveyQuestion, state: AnswerState): SurveyOption[] {
	if (question.type === 'text') return [];
	const chosen = new Set(state.options);
	return (question.options ?? []).filter(option => chosen.has(option.id));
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
export function validateAnswers(questions: SurveyQuestion[], answers: AnswerMap): ValidationResult {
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
			if (text.length > MAX_TEXT_ANSWER_RUNES) {
				errors[question.id] = `回答不能超过 ${MAX_TEXT_ANSWER_RUNES} 个字符`;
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

function QuestionTitle(props: { index: number; question: SurveyQuestion }) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			<span className="text-sm text-muted">{props.index + 1}.</span>
			<h3 className="min-w-0 text-base font-semibold leading-snug">{props.question.title}</h3>
			{props.question.required ? (
				<span className="text-danger" title="必答">
					<span aria-hidden="true">*</span>
					<span className="sr-only">必答</span>
				</span>
			) : (
				<Chip size="sm" variant="soft">
					选填
				</Chip>
			)}
		</div>
	);
}

function OptionRow(props: { children: ReactNode }) {
	return (
		<div className="flex flex-wrap items-center gap-x-3 gap-y-1">{props.children}</div>
	);
}

function OtherTextInput(props: {
	value: string;
	onChange: (value: string) => void;
	disabled: boolean;
}) {
	return (
		<TextField
			className="w-44 shrink-0 sm:w-64"
			value={props.value}
			onChange={props.onChange}
			maxLength={MAX_OTHER_TEXT_RUNES}
			isDisabled={props.disabled}
		>
			<Input
				aria-label="「其它」内容"
				placeholder="请填写补充内容…"
				className="h-8"
			/>
		</TextField>
	);
}

export default function SurveyForm(props: {
	questions: SurveyQuestion[];
	answers: AnswerMap;
	errors: Record<string, string>;
	onChange: (questionID: string, next: AnswerState) => void;
	disabled?: boolean;
}) {
	const { questions, answers, errors, onChange, disabled = false } = props;

	return (
		<div className="space-y-3">
			{questions.map((question, index) => {
				const state = answers[question.id] ?? { options: [], text: '' };
				const options = question.options ?? [];

				const setText = (text: string) => onChange(question.id, { ...state, text });

				return (
					<Card
						key={question.id}
						id={`question-${question.id}`}
						className="border border-border/70 bg-surface"
					>
						<Card.Content className="p-4 sm:p-5">
							<QuestionTitle index={index} question={question} />

							<div className="mt-3">
								{question.type === 'text' ? (
									<TextField fullWidth isDisabled={disabled}>
										<TextArea
											aria-label={question.title}
											value={state.text}
											onChange={event => setText(event.target.value)}
											placeholder="请输入你的回答…"
											className="min-h-24 w-full"
										/>
									</TextField>
								) : question.type === 'single' ? (
									<RadioGroup
										aria-label={question.title}
										className="mt-4 gap-4"
										value={state.options[0] ?? null}
										onChange={value => {
											const keepsText = options.some(
												option => option.other && option.id === value
											);
											onChange(question.id, {
												options: [value],
												text: keepsText ? state.text : ''
											});
										}}
										isDisabled={disabled}
									>
										{options.map(option => (
											<OptionRow key={option.id}>
												<Radio value={option.id} className="mt-0">
													<Radio.Content>
														<Radio.Control>
															<Radio.Indicator />
														</Radio.Control>
														{option.label}
													</Radio.Content>
												</Radio>
												{option.other && state.options.includes(option.id) && (
													<OtherTextInput
														value={state.text}
														onChange={setText}
														disabled={disabled}
													/>
												)}
											</OptionRow>
										))}
									</RadioGroup>
								) : (
									<CheckboxGroup
										aria-label={question.title}
										className="mt-4 gap-4"
										value={state.options}
										onChange={next => {
											const selected = applyMultipleSelection(options, state.options, next);
											const stillOther = options.some(
												option => option.other && selected.includes(option.id)
											);
											onChange(question.id, {
												options: selected,
												text: stillOther ? state.text : ''
											});
										}}
										isDisabled={disabled}
									>
										{options.map(option => (
											<OptionRow key={option.id}>
												<Checkbox value={option.id} className="mt-0">
													<Checkbox.Content>
														<Checkbox.Control>
															<Checkbox.Indicator />
														</Checkbox.Control>
														{option.label}
													</Checkbox.Content>
												</Checkbox>
												{option.other && state.options.includes(option.id) && (
													<OtherTextInput
														value={state.text}
														onChange={setText}
														disabled={disabled}
													/>
												)}
											</OptionRow>
										))}
									</CheckboxGroup>
								)}
							</div>

							{errors[question.id] && (
								<p className="mt-2 text-xs text-danger">{errors[question.id]}</p>
							)}
						</Card.Content>
					</Card>
				);
			})}
		</div>
	);
}
