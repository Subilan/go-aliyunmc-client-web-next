import {
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
  Chip,
  Input,
  Radio,
  RadioGroup,
  TextArea,
  TextField,
} from "@heroui/react";
import type { ComponentType, ReactNode } from "react";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  ClipboardListIcon,
  LogInIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
} from "lucide-react";
import { BackToCenterContent } from "~/components/survey/back-to-center";
import EmptyState from "~/components/empty-state";
import LoadingButton from "~/components/loading-button";
import TurnstileWidget from "~/components/turnstile";
import PublicShell from "~/components/public-shell";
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
import SurveyProgress from "~/components/survey/survey-progress";
import type {
  SurveyFill,
  SurveyQuestion,
  SurveySubmissionCreated,
} from "~/utils/requests/survey";

function QuestionTitle(props: { index: number; question: SurveyQuestion }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">{props.index + 1}.</span>
      <h3 className="min-w-0 text-base font-semibold leading-snug">
        {props.question.title}
      </h3>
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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {props.children}
    </div>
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

function QuestionCard(props: {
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
  const setText = (text: string) => onChange({ ...state, text });
  const textMaxLength =
    question.type === "text" ? textAnswerMaxLength(question) : 0;
  const constraintHint =
    question.type === "text" ? textConstraintHint(question) : "";

  return (
    <Card
      id={`question-${question.id}`}
      className="border border-border/70 bg-surface"
    >
      <Card.Content className="p-4 sm:p-5">
        <QuestionTitle index={props.index} question={question} />

        <div className="mt-3">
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
                    aria-label={question.title}
                    value={state.text}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="请输入你的回答…"
                    className="min-h-24 w-full"
                  />
                ) : (
                  <Input
                    aria-label={question.title}
                    value={state.text}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="请输入你的回答…"
                    className="w-full"
                  />
                )}
              </TextField>
              {!question.regex.trim() && (constraintHint || textMaxLength > 0) && (
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>{constraintHint}</span>
                  <span>
                    {textAnswerLength(state.text)} / {textMaxLength}
                  </span>
                </div>
              )}
            </div>
          ) : question.type === "single" ? (
            <RadioGroup
              aria-label={question.title}
              className="mt-4 gap-4"
              value={state.options[0] ?? null}
              onChange={(value) =>
                onChange(applyOptionsChange(question, state, [value]))
              }
              isDisabled={disabled}
            >
              {options.map((option) => (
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
              onChange={(next) =>
                onChange(applyOptionsChange(question, state, next))
              }
              isDisabled={disabled}
            >
              {options.map((option) => (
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

        {error && <p className="mt-2 text-xs text-danger">{error}</p>}
      </Card.Content>
    </Card>
  );
}

export function HerouiSurveyError(props: {
  error: SurveyError | null;
  onLogin: () => void;
  onRetry: () => void;
  backToCenter: () => void;
}) {
  const copy = surveyErrorCopy(props.error);
  const icon: ComponentType<{ className?: string }> =
    copy.intent === "login"
      ? LogInIcon
      : copy.intent === "closed"
        ? ShieldAlertIcon
        : ClipboardListIcon;

  return (
    <PublicShell>
      <EmptyState
        icon={icon}
        title={copy.title}
        description={copy.description}
        action={
          copy.intent === "login" ? (
            <Button onPress={props.onLogin}>
              <LogInIcon className="size-4" />
              去登录
            </Button>
          ) : copy.intent === "retry" ? (
            <Button variant="secondary" onPress={props.onRetry}>
              <RefreshCwIcon className="size-4" />
              重试
            </Button>
          ) : (
            <Button variant="secondary" onPress={props.backToCenter}>
              <BackToCenterContent iconClassName="size-4" />
            </Button>
          )
        }
      />
    </PublicShell>
  );
}

export function HerouiSurveyOutcome(props: {
  fill: SurveyFill | null;
  created: SurveySubmissionCreated | null;
  backToCenter: () => void;
}) {
  const copy = surveyOutcomeCopy(props.fill, props.created);

  return (
    <PublicShell showIdentityBanner={props.fill?.visibility === "public"}>
      <EmptyState
        icon={CheckCircle2Icon}
        iconClassName="bg-success-soft text-success-soft-foreground"
        title={copy.title}
        description={copy.description}
        action={
          <Button variant="secondary" onPress={props.backToCenter}>
            <BackToCenterContent iconClassName="size-4" />
          </Button>
        }
      />
    </PublicShell>
  );
}

export function HerouiSurveyForm(props: {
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
    <PublicShell
      showIdentityBanner={fill.visibility === "public"}
      bottomSlot={
        <SurveyProgress
          answered={answered}
          total={fill.questions.length}
          tone="heroui"
        />
      }
    >
      <section className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {fill.title}
          </h1>
          {fill.description && (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">
              {fill.description}
            </p>
          )}
        </div>

        <div className="space-y-3">
          {fill.questions.map((question, index) => (
            <QuestionCard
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
        </div>

        <Card
          id="survey-turnstile"
          className="border border-border/70 bg-surface"
        >
          <Card.Content className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">{fill.questions.length + 1}.</span>
              <h3 className="min-w-0 text-base font-semibold leading-snug">
                请确认你不是机器人
                <span className="ml-1 text-danger" title="必答">
                  <span aria-hidden="true">*</span>
                  <span className="sr-only">必答</span>
                </span>
              </h3>
            </div>
            <div className="mt-3">
              <TurnstileWidget
                action="survey_submit"
                onToken={onTurnstileToken}
                resetKey={turnstileResetKey}
                className="w-full max-w-[360px]"
              />
            </div>
          </Card.Content>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <LoadingButton
            onPress={onSubmit}
            isPending={submitting}
            isDisabled={submitting || !turnstileToken}
            size="lg"
          >
            提交问卷
            <ArrowRightIcon />
          </LoadingButton>
        </div>
      </section>
    </PublicShell>
  );
}
