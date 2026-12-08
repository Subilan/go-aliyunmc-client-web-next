import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRightIcon, CheckCircle2Icon } from 'lucide-react';
import {
	applyMultipleSelection,
	MAX_OTHER_TEXT_RUNES,
	MAX_TEXT_ANSWER_RUNES,
	type AnswerMap,
	type AnswerState
} from '~/components/survey/survey-form';
import type {
	SurveyFill,
	SurveyOption,
	SurveyQuestion,
	SurveyQuestionType,
	SurveySubmissionCreated
} from '~/utils/requests/survey';

/** 玻璃皮肤固定在官网的深色画布上，不跟随玩家中心的明暗主题。 */
const PANEL =
	'survey-glass-panel rounded-[1.5rem] border border-white/10 bg-white/[0.055] shadow-[0_28px_70px_-42px_rgba(0,0,0,0.95)] backdrop-blur-xl';

const FOCUS_RING =
	'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#ffc75e]/70 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-[#0b1015]';

const QUESTION_TYPE_LABEL: Record<SurveyQuestionType, string> = {
	single: '单选',
	multiple: '多选',
	text: '文本'
};

/** 玻璃皮肤的外壳：深色画布、页头与极简页脚。 */
function GlassScaffold(props: { children: ReactNode }) {
	return (
		<div className="relative min-h-dvh overflow-clip bg-[#0b1015] text-[#edf1f5]">
			<div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
				<img
					src="/lor-bg/lor-1.webp"
					alt=""
					className="absolute inset-0 size-full object-cover object-center opacity-40"
				/>
				<div className="absolute inset-0 bg-[radial-gradient(60rem_44rem_at_6%_-8%,rgba(36,92,148,0.55),transparent_62%),radial-gradient(52rem_38rem_at_102%_2%,rgba(112,78,30,0.4),transparent_64%),radial-gradient(70rem_52rem_at_48%_108%,rgba(38,66,136,0.5),transparent_68%)]" />
				<div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(8,14,24,0.9)_0%,rgba(8,14,24,0.72)_18%,rgba(11,16,21,0.5)_46%,rgba(11,16,21,0.88)_100%)]" />
				<div className="survey-glass-noise absolute inset-0 opacity-[0.035] mix-blend-screen" />
			</div>

			<header className="relative z-10 mx-auto flex w-full max-w-[1200px] items-center gap-3 px-5 py-6 sm:px-8">
				<Link to="/" className="flex items-center gap-2">
					<img
						src="/seatide-moon.svg"
						alt=""
						width={24}
						height={24}
						className="size-6 shrink-0"
						style={{ imageRendering: 'pixelated' }}
					/>
					<span className="font-minecraft text-lg leading-none tracking-tight text-white">
						SEATiDE
					</span>
					<span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-white/25" />
					<span className="text-sm font-medium leading-none text-white/55">问卷</span>
				</Link>
				<div className="ml-auto flex items-center gap-4">
					<a
						href="https://seatide.net"
						target="_blank"
						rel="noreferrer noopener"
						className="hidden text-sm text-white/55 transition-colors hover:text-white sm:inline"
					>
						官网
					</a>
					<Link
						to="/"
						className="text-sm text-white/55 transition-colors hover:text-white"
					>
						玩家中心
					</Link>
				</div>
			</header>

			<main className="relative z-10 mx-auto w-full max-w-[880px] px-5 pb-24 pt-8 sm:px-8 sm:pt-14">
				{props.children}
			</main>

			<footer className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-col gap-2 px-5 pb-8 text-xs text-white/35 sm:flex-row sm:items-center sm:justify-between sm:px-8">
				<span>© 2026 SEATiDE</span>
				<a
					href="https://seatide.net"
					target="_blank"
					rel="noreferrer noopener"
					className="transition-colors hover:text-white/70"
				>
					seatide.net
				</a>
			</footer>
		</div>
	);
}

/** 问卷标题与说明；标题用像素字体，说明保持正文可读性。 */
function GlassHero(props: { fill: SurveyFill }) {
	const { fill } = props;

	return (
		<div className="max-w-3xl">
			<p className="font-minecraft text-[11px] uppercase tracking-[0.32em] text-[#e8a12a]">
				Seatide Survey
			</p>
			<h1 className="mt-5 font-minecraft-sc text-[2rem] leading-[1.25] text-white sm:text-[2.75rem]">
				{fill.title}
			</h1>
			{fill.description && (
				<p className="mt-5 max-w-2xl whitespace-pre-wrap text-sm leading-7 text-[#b7c0ca] sm:text-base">
					{fill.description}
				</p>
			)}
			<div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-white/55">
				<span className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1">
					第 {fill.version} 版
				</span>
				<span className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1">
					{fill.questions.length} 道题
				</span>
				<span className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1">
					还可提交 {fill.remaining_submissions} 次
				</span>
			</div>
		</div>
	);
}

function Progress(props: { answered: number; total: number }) {
	const percent = props.total === 0 ? 0 : Math.round((props.answered / props.total) * 100);

	return (
		<div className="mt-10">
			<div className="flex items-center justify-between text-xs text-white/45">
				<span>
					已完成 {props.answered} / {props.total}
				</span>
				<span className="font-minecraft tracking-wider">{percent}%</span>
			</div>
			<div className="mt-2 h-px w-full overflow-hidden bg-white/10">
				<div
					className="h-px bg-[#e8a12a] transition-[width] duration-500 ease-out"
					style={{ width: `${percent}%` }}
				/>
			</div>
		</div>
	);
}

function OptionIndicator(props: { multiple: boolean; selected: boolean }) {
	const shape = props.multiple ? 'rounded-[4px]' : 'rounded-full';

	return (
		<span
			aria-hidden="true"
			className={`mt-0.5 grid size-[18px] shrink-0 place-items-center border transition-colors duration-200 ${shape} ${
				props.selected
					? 'border-[#e8a12a] bg-[#e8a12a]'
					: 'border-white/30 bg-transparent'
			}`}
		>
			{props.selected && (
				<span
					className={
						props.multiple
							? 'size-2 bg-[#14161b]'
							: 'size-1.5 rounded-full bg-[#14161b]'
					}
				/>
			)}
		</span>
	);
}

function OtherInput(props: {
	value: string;
	onChange: (value: string) => void;
	disabled: boolean;
	invalid: boolean;
}) {
	return (
		<input
			type="text"
			value={props.value}
			onChange={event => props.onChange(event.target.value)}
			maxLength={MAX_OTHER_TEXT_RUNES}
			disabled={props.disabled}
			placeholder="请填写补充内容…"
			aria-label="「其它」内容"
			aria-invalid={props.invalid || undefined}
			className={`ml-8 mt-2 w-[calc(100%-2rem)] rounded-xl border bg-black/25 px-3 py-2 text-sm text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#e8a12a] focus:ring-2 focus:ring-[#e8a12a]/25 disabled:opacity-60 ${
				props.invalid ? 'border-[#ff8f8f]/70' : 'border-white/12'
			}`}
		/>
	);
}

/** 单选/多选题的一个选项；原生输入保证键盘与读屏可用。 */
function OptionControl(props: {
	question: SurveyQuestion;
	option: SurveyOption;
	type: 'radio' | 'checkbox';
	selected: boolean;
	disabled: boolean;
	onToggle: (checked: boolean) => void;
	other: ReactNode;
}) {
	const { option, type, selected, disabled } = props;

	return (
		<div>
			<label
				className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3 transition-colors duration-200 ${FOCUS_RING} ${
					disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
				} ${
					selected
						? 'border-[#e8a12a]/60 bg-[#e8a12a]/10'
						: 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.075]'
				}`}
			>
				<input
					type={type}
					name={`question-${props.question.id}`}
					value={option.id}
					checked={selected}
					onChange={event => props.onToggle(event.target.checked)}
					disabled={disabled}
					className="sr-only"
				/>
				<OptionIndicator multiple={type === 'checkbox'} selected={selected} />
				<span className="min-w-0 text-sm leading-relaxed text-[#edf1f5]/90">
					{option.label}
				</span>
			</label>
			{props.other}
		</div>
	);
}

function GlassQuestion(props: {
	index: number;
	question: SurveyQuestion;
	state: AnswerState;
	error?: string;
	disabled: boolean;
	onChange: (next: AnswerState) => void;
}) {
	const { question, state, error, disabled, onChange } = props;
	const options = question.options ?? [];
	const errorID = `question-${question.id}-error`;
	const setText = (text: string) => onChange({ ...state, text });

	return (
		<section
			id={`question-${question.id}`}
			aria-labelledby={`question-${question.id}-title`}
			className={`${PANEL} p-5 sm:p-7`}
		>
			<header className="flex items-start gap-3">
				<span className="mt-0.5 font-minecraft-sc text-xl leading-none text-[#e8a12a]">
					{String(props.index + 1).padStart(2, '0')}
				</span>
				<div className="min-w-0 flex-1">
					<h2
						id={`question-${question.id}-title`}
						className="font-minecraft-sc text-base leading-relaxed text-white sm:text-lg"
					>
						{question.title}
						{question.required && (
							<span className="ml-1 text-[#e8a12a]" title="必答">
								<span aria-hidden="true">*</span>
								<span className="sr-only">必答</span>
							</span>
						)}
					</h2>
					<p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-white/35">
						{QUESTION_TYPE_LABEL[question.type]}
						{question.required ? ' · 必答' : ' · 选填'}
					</p>
				</div>
			</header>

			<div className="mt-5">
				{question.type === 'text' ? (
					<div>
						<textarea
							value={state.text}
							onChange={event => setText(event.target.value)}
							maxLength={MAX_TEXT_ANSWER_RUNES}
							rows={4}
							disabled={disabled}
							placeholder="请写下你的回答…"
							aria-label={question.title}
							aria-invalid={error ? true : undefined}
							aria-describedby={error ? errorID : undefined}
							className={`min-h-28 w-full resize-y rounded-2xl border bg-black/25 px-4 py-3 text-sm leading-relaxed text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#e8a12a] focus:ring-2 focus:ring-[#e8a12a]/25 disabled:opacity-60 ${
								error ? 'border-[#ff8f8f]/70' : 'border-white/10'
							}`}
						/>
						<div className="mt-1.5 text-right text-[11px] text-white/30">
							{state.text.length} / {MAX_TEXT_ANSWER_RUNES}
						</div>
					</div>
				) : (
					<fieldset disabled={disabled} aria-describedby={error ? errorID : undefined}>
						<legend className="sr-only">{question.title}</legend>
						<div className="flex flex-col gap-2.5">
							{options.map(option => {
								const selected = state.options.includes(option.id);
								const toggle = (checked: boolean) => {
									if (question.type === 'single') {
										onChange({
											options: checked ? [option.id] : [],
											text: option.other ? state.text : ''
										});
										return;
									}

									const next = checked
										? [...state.options, option.id]
										: state.options.filter(id => id !== option.id);
									const applied = applyMultipleSelection(
										options,
										state.options,
										next
									);
									const stillOther = options.some(
										item => item.other && applied.includes(item.id)
									);
									onChange({
										options: applied,
										text: stillOther ? state.text : ''
									});
								};

								return (
									<OptionControl
										key={option.id}
										question={question}
										option={option}
										type={question.type === 'single' ? 'radio' : 'checkbox'}
										selected={selected}
										disabled={disabled}
										onToggle={toggle}
										other={
											option.other && selected ? (
												<OtherInput
													value={state.text}
													onChange={setText}
													disabled={disabled}
													invalid={Boolean(error)}
												/>
											) : null
										}
									/>
								);
							})}
						</div>
					</fieldset>
				)}
			</div>

			{error && (
				<p id={errorID} role="alert" className="mt-3 text-sm text-[#ff9b9b]">
					{error}
				</p>
			)}
		</section>
	);
}

/** 统计已作答的题目数，用于顶部进度。 */
function countAnswered(questions: SurveyQuestion[], answers: AnswerMap) {
	let answered = 0;
	for (const question of questions) {
		const state = answers[question.id];
		if (!state) continue;
		if (state.options.length > 0 || state.text.trim() !== '') answered++;
	}
	return answered;
}

export function GlassSurveyPage(props: {
	fill: SurveyFill;
	answers: AnswerMap;
	errors: Record<string, string>;
	onChange: (questionID: string, next: AnswerState) => void;
	onSubmit: () => void;
	submitting: boolean;
}) {
	const { fill, answers, errors, onChange, onSubmit, submitting } = props;
	const answered = countAnswered(fill.questions, answers);

	return (
		<GlassScaffold>
			<GlassHero fill={fill} />
			<Progress answered={answered} total={fill.questions.length} />

			<div className="mt-8 flex flex-col gap-4">
				{fill.questions.map((question, index) => (
					<GlassQuestion
						key={question.id}
						index={index}
						question={question}
						state={answers[question.id] ?? { options: [], text: '' }}
						error={errors[question.id]}
						disabled={submitting}
						onChange={next => onChange(question.id, next)}
					/>
				))}
			</div>

			<div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<p className="text-xs leading-relaxed text-white/40">
					提交后会绑定当前版本；修改内容前仍可再次填写。
					<br className="hidden sm:block" />
					这份问卷还可提交 {fill.remaining_submissions} 次。
				</p>
				<button
					type="button"
					onClick={onSubmit}
					disabled={submitting}
					className="group inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-7 py-3.5 text-sm font-medium text-[#14161b] transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc75e] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
				>
					{submitting ? '提交中…' : '提交问卷'}
					<ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
				</button>
			</div>
		</GlassScaffold>
	);
}

export function GlassSurveyLoading() {
	return (
		<GlassScaffold>
			<div className="animate-pulse">
				<div className="h-3 w-32 rounded-full bg-white/10" />
				<div className="mt-6 h-12 w-3/4 rounded-2xl bg-white/[0.08]" />
				<div className="mt-4 h-4 w-full max-w-lg rounded-full bg-white/[0.06]" />
				<div className="mt-10 space-y-4">
					{[0, 1, 2].map(index => (
						<div
							key={index}
							className="h-40 rounded-[1.5rem] border border-white/10 bg-white/[0.04]"
						/>
					))}
				</div>
			</div>
		</GlassScaffold>
	);
}

export function GlassSurveyOutcome(props: {
	fill: SurveyFill;
	created: SurveySubmissionCreated | null;
	backToCenter: () => void;
}) {
	const { fill, created, backToCenter } = props;

	return (
		<GlassScaffold>
			<div className="flex min-h-[52vh] flex-col items-center justify-center text-center">
				<span className="grid size-16 place-items-center rounded-full border border-[#8fe3b0]/30 bg-[#8fe3b0]/10 text-[#a9f0c4]">
					<CheckCircle2Icon className="size-8" />
				</span>
				<h1 className="mt-7 font-minecraft-sc text-2xl leading-snug text-white sm:text-3xl">
					{created ? '提交成功' : '你已提交过这份问卷'}
				</h1>
				<p className="mt-4 max-w-md text-sm leading-7 text-[#b7c0ca]">
					{created
						? '感谢你的填写，我们已经收到这份回答。'
						: `每位填写者最多可提交 ${fill.max_submissions} 次，当前已达到上限。`}
				</p>
				<button
					type="button"
					onClick={backToCenter}
					className="group mt-8 inline-flex items-center gap-3 rounded-2xl bg-white px-7 py-3.5 text-sm font-medium text-[#14161b] transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc75e]"
				>
					返回玩家中心
					<ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
				</button>
			</div>
		</GlassScaffold>
	);
}
