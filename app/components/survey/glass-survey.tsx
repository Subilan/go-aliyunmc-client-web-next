import type { ReactNode } from "react";
import { Button, Input, TextArea, TextField } from "@heroui/react";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClipboardListIcon,
  LogInIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
} from "lucide-react";
import Footer from "~/footer";
import LoadingButton from "~/components/loading-button";
import TurnstileWidget from "~/components/turnstile";
import { BackToCenterContent } from "~/components/survey/back-to-center";
import SurveyIdentityBanner from "~/components/survey/survey-identity-banner";
import SurveyNavbar from "~/components/survey/survey-navbar";
import SurveyProgress from "~/components/survey/survey-progress";
import {
  applyOptionsChange,
  countAnswered,
  MAX_OTHER_TEXT_RUNES,
  surveyErrorCopy,
  surveyOutcomeCopy,
  textAnswerLength,
  textAnswerMaxLength,
  textConstraintHint,
  type AnswerMap,
  type AnswerState,
  type SurveyError,
} from "~/components/survey/survey-model";
import type {
  SurveyFill,
  SurveyOption,
  SurveyQuestion,
  SurveySubmissionCreated,
} from "~/utils/requests/survey";

/** 玻璃皮肤固定在官网的深色画布上，不跟随玩家中心的明暗主题。 */
const PANEL =
  "survey-glass-panel rounded-[1.5rem] bg-white/[0.055] shadow-[0_28px_70px_-42px_rgba(0,0,0,0.95)] backdrop-blur-xl";

const FOCUS_RING =
  "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#ffc75e]/70 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-[#0b1015]";

/** 玻璃皮肤的外壳：深色画布、页头与共享页脚。 */
function GlassScaffold(props: {
  children: ReactNode;
  bottomSlot?: ReactNode;
  showIdentityBanner?: boolean;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-clip bg-[#0b1015] text-[#edf1f5]">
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

      <SurveyNavbar
        tone="glass"
        items={[
          { kind: "external", label: "官网", href: "https://seatide.net" },
        ]}
        bottomSlot={props.bottomSlot}
      />
      {props.showIdentityBanner && <SurveyIdentityBanner tone="glass" />}

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
        {props.children}
      </main>

      <Footer variant="glass" />
    </div>
  );
}

/** 问卷标题与说明；标题用像素字体，说明保持正文可读性。 */
function GlassHero(props: { fill: SurveyFill }) {
  const { fill } = props;

  return (
    <div className="max-w-3xl">
      <p className="font-minecraft text-sm uppercase tracking-[0.32em] text-[#e8a12a] sm:text-base">
        Seatide Survey
      </p>
      <h1 className="mt-5 font-minecraft-sc text-[2rem] leading-[1.25] tracking-[-0.04em] text-white sm:text-[2.75rem] sm:tracking-[-0.06em]">
        {fill.title}
      </h1>
      {fill.description && (
        <p className="mt-5 max-w-2xl whitespace-pre-wrap text-sm leading-7 text-[#b7c0ca] sm:text-base">
          {fill.description}
        </p>
      )}
    </div>
  );
}

function OptionIndicator(props: { multiple: boolean; selected: boolean }) {
  const shape = props.multiple ? "rounded-[4px]" : "rounded-full";

  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 grid size-[18px] shrink-0 place-items-center border transition-colors duration-200 ${shape} ${
        props.selected
          ? "border-[#e8a12a] bg-[#e8a12a]"
          : "border-white/30 bg-transparent"
      }`}
    >
      {props.selected && (
        <CheckIcon className="size-3 text-[#14161b]" strokeWidth={3.5} />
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
      onChange={(event) => props.onChange(event.target.value)}
      maxLength={MAX_OTHER_TEXT_RUNES}
      disabled={props.disabled}
      placeholder="请填写补充内容…"
      aria-label="「其它」内容"
      aria-invalid={props.invalid || undefined}
      className={`mt-2 w-full rounded-xl border bg-black/25 px-3 py-2 text-sm text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#e8a12a] focus:ring-2 focus:ring-[#e8a12a]/25 disabled:opacity-60 ${
        props.invalid ? "border-[#ff8f8f]/70" : "border-white/12"
      }`}
    />
  );
}

/** 单选/多选题的一个选项；原生输入保证键盘与读屏可用。 */
function OptionControl(props: {
  question: SurveyQuestion;
  option: SurveyOption;
  type: "radio" | "checkbox";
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
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        } ${
          selected
            ? "border-[#e8a12a]/60 bg-[#e8a12a]/10"
            : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.075]"
        }`}
      >
        <input
          type={type}
          name={`question-${props.question.id}`}
          value={option.id}
          checked={selected}
          onChange={(event) => props.onToggle(event.target.checked)}
          disabled={disabled}
          className="sr-only"
        />
        <OptionIndicator multiple={type === "checkbox"} selected={selected} />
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
  onValidate: (next: AnswerState) => void;
}) {
  const { question, state, error, disabled, onChange, onValidate } = props;
  const options = question.options ?? [];
  const errorID = `question-${question.id}-error`;
  const setText = (text: string) => onChange({ ...state, text });
  const textMaxLength =
    question.type === "text" ? textAnswerMaxLength(question) : 0;
  const constraintHint =
    question.type === "text" ? textConstraintHint(question) : "";
  const textFieldClassName = `w-full rounded-2xl border bg-black/25 text-sm leading-relaxed text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#e8a12a] focus:ring-2 focus:ring-[#e8a12a]/25 disabled:opacity-60 ${
    error ? "border-[#ff8f8f]/70" : "border-white/10"
  }`;

  return (
    <section
      id={`question-${question.id}`}
      aria-labelledby={`question-${question.id}-title`}
      className={`${PANEL} p-5 sm:p-7`}
    >
      <header className="flex items-baseline gap-3">
        <span className="font-minecraft-sc text-xl leading-none text-[#e8a12a]">
          {String(props.index + 1).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <h2
            id={`question-${question.id}-title`}
            className="font-minecraft-sc text-xl leading-tight text-white"
          >
            {question.title}
            {question.required && (
              <span className="ml-1 text-[#e8a12a]" title="必答">
                <span aria-hidden="true">*</span>
                <span className="sr-only">必答</span>
              </span>
            )}
          </h2>
        </div>
      </header>

      <div className="mt-5">
        {question.type === "text" ? (
          <div>
            <TextField
              fullWidth
              aria-label={question.title}
              isDisabled={disabled}
              maxLength={textMaxLength}
              minLength={question.regex.trim() ? undefined : question.min_length}
              onBlur={() => onValidate(state)}
            >
              {question.multiline ? (
                <TextArea
                  value={state.text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="请写下你的回答…"
                  aria-label={question.title}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorID : undefined}
                  className={`${textFieldClassName} min-h-28 resize-y px-4 py-3`}
                />
              ) : (
                <Input
                  value={state.text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="请写下你的回答…"
                  aria-label={question.title}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorID : undefined}
                  className={`${textFieldClassName} px-4 py-2.5`}
                />
              )}
            </TextField>
            {!question.regex.trim() && (
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/30">
                <span>{constraintHint}</span>
                {textMaxLength > 0 && (
                  <span>
                    {textAnswerLength(state.text)} / {textMaxLength}
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <fieldset
            disabled={disabled}
            aria-describedby={error ? errorID : undefined}
          >
            <legend className="sr-only">{question.title}</legend>
            <div className="flex flex-col gap-2.5">
              {options.map((option) => {
                const selected = state.options.includes(option.id);
                const toggle = (checked: boolean) =>
                  onChange(
                    applyOptionsChange(
                      question,
                      state,
                      question.type === "single"
                        ? checked
                          ? [option.id]
                          : []
                        : checked
                          ? [...state.options, option.id]
                          : state.options.filter((id) => id !== option.id),
                    ),
                  );

                return (
                  <OptionControl
                    key={option.id}
                    question={question}
                    option={option}
                    type={question.type === "single" ? "radio" : "checkbox"}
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

export function GlassSurveyForm(props: {
  fill: SurveyFill;
  answers: AnswerMap;
  errors: Record<string, string>;
  onChange: (questionID: string, next: AnswerState) => void;
  onValidate: (questionID: string, next: AnswerState) => void;
  onSubmit: () => void;
  submitting: boolean;
  turnstileToken: string;
  onTurnstileToken: (token: string) => void;
  turnstileResetKey: number;
}) {
  const {
    fill,
    answers,
    errors,
    onChange,
    onValidate,
    onSubmit,
    submitting,
    turnstileToken,
    onTurnstileToken,
    turnstileResetKey,
  } = props;
  const answered = countAnswered(fill.questions, answers);

  return (
    <GlassScaffold
      showIdentityBanner={fill.visibility === "public"}
      bottomSlot={
        <SurveyProgress
          answered={answered}
          total={fill.questions.length}
          tone="glass"
        />
      }
    >
      <GlassHero fill={fill} />

      <div className="mt-8 flex flex-col gap-4">
        {fill.questions.map((question, index) => (
          <GlassQuestion
            key={question.id}
            index={index}
            question={question}
            state={answers[question.id] ?? { options: [], text: "" }}
            error={errors[question.id]}
            disabled={submitting}
            onChange={(next) => onChange(question.id, next)}
            onValidate={(next) => onValidate(question.id, next)}
          />
        ))}

        <section
          id="survey-turnstile"
          aria-labelledby="survey-turnstile-title"
          className={`${PANEL} p-5 sm:p-7`}
        >
          <header className="flex items-baseline gap-3">
            <span className="font-minecraft-sc text-xl leading-none text-[#e8a12a]">
              {String(fill.questions.length + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0 flex-1">
              <h2
                id="survey-turnstile-title"
                className="font-minecraft-sc text-xl leading-tight text-white"
              >
                请确认你不是机器人
                <span className="ml-1 text-[#e8a12a]" title="必答">
                  <span aria-hidden="true">*</span>
                  <span className="sr-only">必答</span>
                </span>
              </h2>
            </div>
          </header>
          <div className="mt-5">
            <TurnstileWidget
              action="survey_submit"
              onToken={onTurnstileToken}
              resetKey={turnstileResetKey}
              theme="dark"
              className="w-full max-w-[360px]"
            />
          </div>
        </section>
      </div>

      <div className="mt-6 flex justify-end">
        <LoadingButton
          size="lg"
          isPending={submitting}
          isDisabled={submitting || !turnstileToken}
          onPress={onSubmit}
          className="[--button-bg:white] [--button-bg-hover:rgba(255,255,255,0.9)] [--button-bg-pressed:rgba(255,255,255,0.8)] [--button-fg:#14161b]"
        >
          提交问卷
          <ArrowRightIcon />
        </LoadingButton>
      </div>
    </GlassScaffold>
  );
}

export function GlassSurveyOutcome(props: {
  fill: SurveyFill | null;
  created: SurveySubmissionCreated | null;
  backToCenter: () => void;
}) {
  const copy = surveyOutcomeCopy(props.fill, props.created);

  return (
    <GlassScaffold showIdentityBanner={props.fill?.visibility === "public"}>
      <div className="flex min-h-[52vh] flex-col items-center justify-center text-center">
        <span className="grid size-16 place-items-center rounded-full border border-[#8fe3b0]/30 bg-[#8fe3b0]/10 text-[#a9f0c4]">
          <CheckCircle2Icon className="size-8" />
        </span>
        <h1 className="mt-7 font-minecraft-sc text-2xl leading-snug text-white sm:text-3xl">
          {copy.title}
        </h1>
        <p className="mt-4 max-w-md text-sm leading-7 text-[#b7c0ca]">
          {copy.description}
        </p>
        <Button
          size="lg"
          onPress={props.backToCenter}
          className="mt-8 [--button-bg:white] [--button-bg-hover:rgba(255,255,255,0.9)] [--button-bg-pressed:rgba(255,255,255,0.8)] [--button-fg:#14161b]"
        >
          <BackToCenterContent />
        </Button>
      </div>
    </GlassScaffold>
  );
}

export function GlassSurveyError(props: {
  error: SurveyError | null;
  onLogin: () => void;
  onRetry: () => void;
  backToCenter: () => void;
}) {
  const copy = surveyErrorCopy(props.error);
  const Icon =
    copy.intent === "login"
      ? LogInIcon
      : copy.intent === "closed"
        ? ShieldAlertIcon
        : ClipboardListIcon;

  return (
    <GlassScaffold>
      <div className="flex min-h-[52vh] flex-col items-center justify-center text-center">
        <span className="grid size-16 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-white/70">
          <Icon className="size-7" />
        </span>
        <h1 className="mt-7 font-minecraft-sc text-2xl leading-snug text-white sm:text-3xl">
          {copy.title}
        </h1>
        <p className="mt-4 max-w-md text-sm leading-7 text-[#b7c0ca]">
          {copy.description}
        </p>
        {copy.intent === "login" ? (
          <Button
            size="lg"
            onPress={props.onLogin}
            className="mt-8 [--button-bg:white] [--button-bg-hover:rgba(255,255,255,0.9)] [--button-bg-pressed:rgba(255,255,255,0.8)] [--button-fg:#14161b]"
          >
            去登录
            <ArrowRightIcon />
          </Button>
        ) : (
          <Button
            size="lg"
            onPress={
              copy.intent === "retry" ? props.onRetry : props.backToCenter
            }
            className="mt-8 [--button-bg:white] [--button-bg-hover:rgba(255,255,255,0.9)] [--button-bg-pressed:rgba(255,255,255,0.8)] [--button-fg:#14161b]"
          >
            {copy.intent === "retry" ? (
              <>
                重试
                <RefreshCwIcon className="size-4" />
              </>
            ) : (
              <BackToCenterContent />
            )}
          </Button>
        )}
      </div>
    </GlassScaffold>
  );
}
