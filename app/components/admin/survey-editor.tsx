import {
	Button,
	Card,
	Chip,
	Input,
	Label,
	ListBox,
	NumberField,
	Select,
	Switch,
	TextArea,
	TextField
} from '@heroui/react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import {
	questionTypeText,
	surveySkinText,
	type SurveyDetail,
	type SurveyQuestionInput,
	type SurveyQuestionType,
	type SurveySkin,
	type SurveyVisibility
} from '~/utils/requests/survey';

export interface SurveyOptionDraft {
	label: string;
	other: boolean;
	exclusive: boolean;
}

export interface SurveyQuestionDraft {
	type: SurveyQuestionType;
	title: string;
	required: boolean;
	options: SurveyOptionDraft[];
}

export interface SurveyDraft {
	title: string;
	description: string;
	visibility: SurveyVisibility;
	skin: SurveySkin;
	maxSubmissions: number;
	enabled: boolean;
	questions: SurveyQuestionDraft[];
}

function emptyOption(): SurveyOptionDraft {
	return { label: '', other: false, exclusive: false };
}

export function createEmptyDraft(): SurveyDraft {
	return {
		title: '',
		description: '',
		visibility: 'site',
		skin: 'heroui',
		maxSubmissions: 1,
		enabled: true,
		questions: [{ type: 'text', title: '', required: true, options: [] }]
	};
}

export function draftFromDetail(detail: SurveyDetail): SurveyDraft {
	return {
		title: detail.title,
		description: detail.description,
		visibility: detail.visibility,
		skin: detail.skin,
		maxSubmissions: detail.max_submissions,
		enabled: detail.enabled,
		questions: detail.questions.map(question => ({
			type: question.type,
			title: question.title,
			required: question.required,
			options: (question.options ?? []).map(option => ({
				label: option.label,
				other: option.other,
				exclusive: option.exclusive
			}))
		}))
	};
}

/** 题目草稿转为接口载荷；ID 由服务端重新生成，这里不发送。 */
export function questionsToInput(questions: SurveyQuestionDraft[]): SurveyQuestionInput[] {
	return questions.map(question => ({
		type: question.type,
		title: question.title.trim(),
		required: question.required,
		...(question.type === 'text'
			? {}
			: {
					options: question.options.map(option => ({
						label: option.label.trim(),
						other: option.other,
						exclusive: option.exclusive
					}))
				})
	}));
}

/** 客户端预校验，规则与后端一致；返回第一条错误信息。 */
export function validateDraft(draft: SurveyDraft): string | null {
	const title = draft.title.trim();
	if (!title) return '标题不能为空';
	if (title.length > 200) return '标题不能超过 200 个字符';
	if (draft.description.trim().length > 2000) return '简介不能超过 2000 个字符';
	if (!Number.isFinite(draft.maxSubmissions) || draft.maxSubmissions < 1) {
		return '最大提交次数必须大于 0';
	}
	if (draft.questions.length === 0) return '问卷至少需要一道题';
	if (draft.questions.length > 100) return '题目不能超过 100 道';

	for (let index = 0; index < draft.questions.length; index++) {
		const question = draft.questions[index];
		const position = index + 1;

		if (!question.title.trim()) return `第 ${position} 题的标题不能为空`;
		if (question.title.trim().length > 200) return `第 ${position} 题的标题不能超过 200 个字符`;
		if (question.type === 'text') continue;

		if (question.options.length < 2) return `第 ${position} 题至少需要 2 个选项`;
		if (question.options.length > 100) return `第 ${position} 题的选项不能超过 100 个`;

		let otherCount = 0;
		for (let optionIndex = 0; optionIndex < question.options.length; optionIndex++) {
			const option = question.options[optionIndex];
			if (!option.label.trim()) {
				return `第 ${position} 题的第 ${optionIndex + 1} 个选项内容不能为空`;
			}
			if (option.label.trim().length > 200) {
				return `第 ${position} 题的第 ${optionIndex + 1} 个选项不能超过 200 个字符`;
			}
			if (option.other) otherCount++;
		}
		if (otherCount > 1) return `第 ${position} 题只能有一个「其它」选项`;
	}

	return null;
}

const QUESTION_TYPE_LABEL: Record<SurveyQuestionType, string> = {
	single: '单选',
	multiple: '多选',
	text: '文本'
};

/** 题目与设置编辑器，创建与编辑共用。 */
export default function SurveyEditor(props: {
	draft: SurveyDraft;
	onChange: (next: SurveyDraft) => void;
	disabled?: boolean;
}) {
	const { draft, onChange, disabled = false } = props;

	const updateQuestion = (index: number, next: SurveyQuestionDraft) => {
		onChange({
			...draft,
			questions: draft.questions.map((question, i) => (i === index ? next : question))
		});
	};

	const updateOption = (questionIndex: number, optionIndex: number, next: SurveyOptionDraft) => {
		const question = draft.questions[questionIndex];
		updateQuestion(questionIndex, {
			...question,
			options: question.options.map((option, i) => (i === optionIndex ? next : option))
		});
	};

	const changeQuestionType = (index: number, type: SurveyQuestionType) => {
		const question = draft.questions[index];
		if (question.type === type) return;

		updateQuestion(index, {
			...question,
			type,
			options:
				type === 'text'
					? []
					: question.options.length >= 2
						? question.options
						: [emptyOption(), emptyOption()]
		});
	};

	return (
		<div className="flex flex-col gap-4">
			<TextField fullWidth isDisabled={disabled}>
				<Label>标题</Label>
				<Input
					value={draft.title}
					onChange={event => onChange({ ...draft, title: event.target.value })}
					placeholder="例如：Seatide 白名单问卷"
				/>
			</TextField>

			<TextField fullWidth isDisabled={disabled}>
				<Label>简介</Label>
				<TextArea
					className="min-h-20 w-full"
					value={draft.description}
					onChange={event => onChange({ ...draft, description: event.target.value })}
					placeholder="说明填写目的、截止时间等（可选）"
				/>
			</TextField>

			<div className="grid gap-3 sm:grid-cols-3">
				<Select
					value={draft.visibility}
					onChange={value =>
						onChange({ ...draft, visibility: String(value) as SurveyVisibility })
					}
					isDisabled={disabled}
				>
					<Label>可见范围</Label>
					<Select.Trigger>
						<Select.Value />
						<Select.Indicator />
					</Select.Trigger>
					<Select.Popover>
						<ListBox>
							<ListBox.Item id="site" textValue="仅站内用户">
								仅站内用户
								<ListBox.ItemIndicator />
							</ListBox.Item>
							<ListBox.Item id="public" textValue="所有人可填写">
								所有人可填写
								<ListBox.ItemIndicator />
							</ListBox.Item>
						</ListBox>
					</Select.Popover>
				</Select>

				<Select
					value={draft.skin}
					onChange={value =>
						onChange({ ...draft, skin: String(value) as SurveySkin })
					}
					isDisabled={disabled}
				>
					<Label>填写页皮肤</Label>
					<Select.Trigger>
						<Select.Value />
						<Select.Indicator />
					</Select.Trigger>
					<Select.Popover>
						<ListBox>
							{(['heroui', 'glass'] as SurveySkin[]).map(skin => (
								<ListBox.Item
									key={skin}
									id={skin}
									textValue={surveySkinText(skin)}
								>
									{surveySkinText(skin)}
									<ListBox.ItemIndicator />
								</ListBox.Item>
							))}
						</ListBox>
					</Select.Popover>
				</Select>

				<NumberField
					value={draft.maxSubmissions}
					onChange={value =>
						onChange({
							...draft,
							maxSubmissions: Number.isFinite(value) ? value : 1
						})
					}
					minValue={1}
					isDisabled={disabled}
				>
					<Label>每人最多提交次数</Label>
					<NumberField.Group>
						<NumberField.DecrementButton />
						<NumberField.Input className="w-16" />
						<NumberField.IncrementButton />
					</NumberField.Group>
				</NumberField>
			</div>

			<Switch
				isSelected={draft.enabled}
				onChange={enabled => onChange({ ...draft, enabled })}
				isDisabled={disabled}
			>
				<Switch.Content>
					<Switch.Control>
						<Switch.Thumb />
					</Switch.Control>
					<span className="text-sm">启用问卷（停用后无法填写与提交）</span>
				</Switch.Content>
			</Switch>

			<div className="mt-2 flex items-center justify-between gap-2">
				<h3 className="text-sm font-semibold text-muted">
					题目 · 共 {draft.questions.length} 道
				</h3>
				<Button
					size="sm"
					variant="secondary"
					onPress={() =>
						onChange({
							...draft,
							questions: [
								...draft.questions,
								{ type: 'text', title: '', required: true, options: [] }
							]
						})
					}
					isDisabled={disabled || draft.questions.length >= 100}
				>
					<PlusIcon className="size-4" />
					添加题目
				</Button>
			</div>

			<div className="flex flex-col gap-3">
				{draft.questions.map((question, questionIndex) => (
					<Card key={questionIndex} className="border border-border/70 bg-surface-secondary">
						<Card.Content className="flex flex-col gap-3 p-4">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<span className="text-sm text-muted">
										第 {questionIndex + 1} 题
									</span>
									<Chip size="sm" variant="soft">
										{questionTypeText(question.type)}
									</Chip>
								</div>
								<Button
									size="sm"
									variant="ghost"
									onPress={() =>
										onChange({
											...draft,
											questions: draft.questions.filter(
												(_, i) => i !== questionIndex
											)
										})
									}
									isDisabled={disabled || draft.questions.length <= 1}
								>
									<Trash2Icon className="size-3.5" />
									删除题目
								</Button>
							</div>

							<div className="grid gap-3 sm:grid-cols-[1fr_auto]">
								<TextField fullWidth isDisabled={disabled}>
									<Label>题目</Label>
									<Input
										value={question.title}
										onChange={event =>
											updateQuestion(questionIndex, {
												...question,
												title: event.target.value
											})
										}
										placeholder="题目内容"
									/>
								</TextField>

								<Select
									className="sm:w-36"
									value={question.type}
									onChange={value =>
										changeQuestionType(
											questionIndex,
											String(value) as SurveyQuestionType
										)
									}
									isDisabled={disabled}
								>
									<Label>题型</Label>
									<Select.Trigger>
										<Select.Value />
										<Select.Indicator />
									</Select.Trigger>
									<Select.Popover>
										<ListBox>
											{(Object.keys(QUESTION_TYPE_LABEL) as SurveyQuestionType[]).map(
												type => (
													<ListBox.Item
														key={type}
														id={type}
														textValue={QUESTION_TYPE_LABEL[type]}
													>
														{QUESTION_TYPE_LABEL[type]}
														<ListBox.ItemIndicator />
													</ListBox.Item>
												)
											)}
										</ListBox>
									</Select.Popover>
								</Select>
							</div>

							<Switch
								isSelected={question.required}
								onChange={required =>
									updateQuestion(questionIndex, { ...question, required })
								}
								isDisabled={disabled}
							>
								<Switch.Content>
									<Switch.Control>
										<Switch.Thumb />
									</Switch.Control>
									<span className="text-sm">必答题</span>
								</Switch.Content>
							</Switch>

							{question.type !== 'text' && (
								<div className="flex flex-col gap-2">
									<span className="text-xs text-muted">
										选项（至少 2 个；「其它」必须补充文本，「互斥」与其他选项不可同选）
									</span>
									{question.options.map((option, optionIndex) => (
										<div
											key={optionIndex}
											className="flex flex-wrap items-end gap-2"
										>
											<TextField
												className="min-w-40 flex-1"
												isDisabled={disabled}
											>
												<Input
													aria-label={`选项 ${optionIndex + 1}`}
													value={option.label}
													onChange={event =>
														updateOption(questionIndex, optionIndex, {
															...option,
															label: event.target.value
														})
													}
													placeholder={`选项 ${optionIndex + 1}`}
												/>
											</TextField>

											<Switch
												isSelected={option.other}
												onChange={other =>
													updateOption(questionIndex, optionIndex, {
														...option,
														other,
														exclusive: other ? false : option.exclusive
													})
												}
												isDisabled={disabled}
											>
												<Switch.Content>
													<Switch.Control>
														<Switch.Thumb />
													</Switch.Control>
													<span className="text-xs">其它</span>
												</Switch.Content>
											</Switch>

											<Switch
												isSelected={option.exclusive}
												onChange={exclusive =>
													updateOption(questionIndex, optionIndex, {
														...option,
														exclusive,
														other: exclusive ? false : option.other
													})
												}
												isDisabled={disabled}
											>
												<Switch.Content>
													<Switch.Control>
														<Switch.Thumb />
													</Switch.Control>
													<span className="text-xs">互斥</span>
												</Switch.Content>
											</Switch>

											<Button
												isIconOnly
												size="sm"
												variant="ghost"
												aria-label={`删除选项 ${optionIndex + 1}`}
												onPress={() =>
													updateQuestion(questionIndex, {
														...question,
														options: question.options.filter(
															(_, i) => i !== optionIndex
														)
													})
												}
												isDisabled={disabled || question.options.length <= 2}
											>
												<Trash2Icon className="size-3.5" />
											</Button>
										</div>
									))}
									<Button
										size="sm"
										variant="tertiary"
										onPress={() =>
											updateQuestion(questionIndex, {
												...question,
												options: [...question.options, emptyOption()]
											})
										}
										isDisabled={disabled || question.options.length >= 100}
									>
										<PlusIcon className="size-4" />
										添加选项
									</Button>
								</div>
							)}
						</Card.Content>
					</Card>
				))}
			</div>
		</div>
	);
}
