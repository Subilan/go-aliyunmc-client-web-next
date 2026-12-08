import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { MetaArgs } from 'react-router';
import { Button, Skeleton } from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	ArrowRightIcon,
	CheckCircle2Icon,
	ClipboardListIcon,
	LogInIcon,
	RefreshCwIcon,
	ShieldAlertIcon
} from 'lucide-react';
import EmptyState from '~/components/empty-state';
import PublicShell from '~/components/public-shell';
import {
	GlassSurveyLoading,
	GlassSurveyOutcome,
	GlassSurveyPage
} from '~/components/survey/glass-survey';
import SurveyForm, {
	validateAnswers,
	type AnswerMap,
	type AnswerState
} from '~/components/survey/survey-form';
import { buildLoginPath } from '~/utils/login-redirect';
import {
	getSurveyFill,
	submitSurvey,
	type SurveyFill,
	type SurveySubmissionCreated
} from '~/utils/requests/survey';
import { Times } from '~/utils/times';

export function meta({}: MetaArgs) {
	return [
		{ title: '填写问卷 - Seatide 玩家中心' },
		{ name: 'description', content: '填写 Seatide 问卷。' }
	];
}

type PageState = 'loading' | 'ready' | 'submitted' | 'error';

interface ErrorInfo {
	status: number;
	message: string;
}

export default function SurveyFillPage() {
	const { token = '' } = useParams();
	const navigate = useNavigate();

	const [state, setState] = useState<PageState>('loading');
	const [fill, setFill] = useState<SurveyFill | null>(null);
	const [errorInfo, setErrorInfo] = useState<ErrorInfo | null>(null);
	const [answers, setAnswers] = useState<AnswerMap>({});
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [submitting, setSubmitting] = useState(false);
	const [created, setCreated] = useState<SurveySubmissionCreated | null>(null);

	const load = useCallback(async () => {
		setState('loading');
		const result = await getSurveyFill(token);
		if (result.data) {
			const view = result.data;
			setFill(view);
			setAnswers(current => {
				const next: AnswerMap = {};
				for (const question of view.questions) {
					next[question.id] = current[question.id] ?? { options: [], text: '' };
				}
				return next;
			});
			setErrorInfo(null);
			setState(view.can_submit ? 'ready' : 'submitted');
			return;
		}

		setErrorInfo({ status: result.status, message: result.error });
		setState('error');
	}, [token]);

	useEffect(() => {
		void load();
	}, [load]);

	async function handleSubmit() {
		if (!fill) return;

		const result = validateAnswers(fill.questions, answers);
		setErrors(result.errors);
		if (!result.valid) {
			toast.danger('还有题目没有按要求填写');
			const firstInvalid = fill.questions.find(question => result.errors[question.id]);
			if (firstInvalid) {
				document
					.getElementById(`question-${firstInvalid.id}`)
					?.scrollIntoView({ behavior: 'smooth', block: 'center' });
			}
			return;
		}

		setSubmitting(true);
		const response = await submitSurvey(token, {
			version: fill.version,
			answers: result.answers
		});
		setSubmitting(false);

		if (response.data) {
			setCreated(response.data);
			setState('submitted');
			setErrors({});
			window.scrollTo({ top: 0, behavior: 'smooth' });
			return;
		}

		toast.danger(response.error);
		// 版本过期或已达上限：重新拉取填写视图，让页面反映当前状态。
		if (response.status === 409) void load();
	}

	function goLogin() {
		navigate(buildLoginPath(`/survey/${token}`));
	}

	function changeAnswer(questionID: string, next: AnswerState) {
		setAnswers(current => ({ ...current, [questionID]: next }));
		setErrors(current => {
			if (!current[questionID]) return current;
			const copy = { ...current };
			delete copy[questionID];
			return copy;
		});
	}

	const glass = fill?.skin === 'glass';

	if (state === 'loading') {
		if (glass) return <GlassSurveyLoading />;
		return (
			<PublicShell section="问卷">
				<div className="space-y-4">
					<Skeleton className="h-9 w-64 rounded-xl" />
					<Skeleton className="h-4 w-full max-w-md rounded-lg" />
					{[0, 1, 2].map(index => (
						<Skeleton key={index} className="h-32 rounded-2xl" />
					))}
				</div>
			</PublicShell>
		);
	}

	if (state === 'error') {
		const status = errorInfo?.status ?? 0;

		if (status === 401) {
			return (
				<PublicShell section="问卷">
					<EmptyState
						icon={LogInIcon}
						title="请先登录"
						description="这份问卷仅限 Seatide 站内用户填写，登录后会回到本页继续填写。"
						action={
							<Button onPress={goLogin}>
								<LogInIcon className="size-4" />
								去登录
							</Button>
						}
					/>
				</PublicShell>
			);
		}

		return (
			<PublicShell section="问卷">
				<EmptyState
					icon={status === 403 ? ShieldAlertIcon : ClipboardListIcon}
					title={
						status === 403
							? '问卷已停用'
							: status === 404
								? '问卷不存在'
								: '无法加载问卷'
					}
					description={
						status === 403
							? '发布者已经关闭了这份问卷，暂时无法填写。'
							: status === 404
								? '链接可能有误，或者问卷已被删除。'
								: (errorInfo?.message ?? '请稍后重试。')
					}
					action={
						status === 403 || status === 404 ? (
							<Button variant="secondary" onPress={() => navigate('/')}>
								返回玩家中心
							</Button>
						) : (
							<Button variant="secondary" onPress={() => void load()}>
								<RefreshCwIcon className="size-4" />
								重试
							</Button>
						)
					}
				/>
			</PublicShell>
		);
	}

	if (state === 'submitted') {
		if (glass && fill) {
			return (
				<GlassSurveyOutcome
					fill={fill}
					created={created}
					backToCenter={() => navigate('/')}
				/>
			);
		}
		return (
			<PublicShell section="问卷">
				<EmptyState
					icon={CheckCircle2Icon}
					iconClassName="bg-success-soft text-success-soft-foreground"
					title={created ? '提交成功' : '你已提交过这份问卷'}
					description={
						created
							? `感谢填写，提交时间：${Times.formatDate(created.submitted_at)}。`
							: fill
								? `每位填写者最多可提交 ${fill.max_submissions} 次，当前已达到上限。`
								: '当前已达到可提交次数上限。'
					}
					action={
						<Button variant="secondary" onPress={() => navigate('/')}>
							返回玩家中心
						</Button>
					}
				/>
			</PublicShell>
		);
	}

	if (!fill) return null;

	if (glass) {
		return (
			<GlassSurveyPage
				fill={fill}
				answers={answers}
				errors={errors}
				onChange={changeAnswer}
				onSubmit={() => void handleSubmit()}
				submitting={submitting}
			/>
		);
	}

	return (
		<PublicShell section="问卷">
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

				<SurveyForm
					questions={fill.questions}
					answers={answers}
					errors={errors}
					onChange={changeAnswer}
					disabled={submitting}
				/>

				<div className="flex flex-wrap items-center justify-end gap-3 pt-2">
					<Button onPress={handleSubmit} isPending={submitting} size="lg">
						提交问卷
						<ArrowRightIcon />
					</Button>
				</div>
			</section>
		</PublicShell>
	);
}
