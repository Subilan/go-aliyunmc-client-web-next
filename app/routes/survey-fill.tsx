import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { MetaArgs } from 'react-router';
import { Button, Chip, Skeleton } from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	CheckCircle2Icon,
	ClipboardListIcon,
	LogInIcon,
	RefreshCwIcon,
	ShieldAlertIcon
} from 'lucide-react';
import ThemeToggle from '~/components/theme-toggle';
import EmptyState from '~/components/empty-state';
import SurveyForm, {
	emptyAnswerMap,
	validateAnswers,
	type AnswerMap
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

function PageShell(props: { children: React.ReactNode }) {
	const navigate = useNavigate();

	return (
		<div className="flex min-h-dvh flex-col bg-background">
			<header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
				<div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-3 px-4">
					<Link to="/" className="flex items-center gap-2">
						<img
							src="/seatide-moon.svg"
							alt=""
							width={24}
							height={24}
							className="size-6 shrink-0"
							style={{ imageRendering: 'pixelated' }}
						/>
						<span className="font-minecraft text-lg leading-none tracking-tight">
							SEATiDE
						</span>
						<span
							aria-hidden="true"
							className="h-3.5 w-px shrink-0 bg-muted opacity-40"
						/>
						<span className="text-sm font-medium leading-none text-muted">问卷</span>
					</Link>
					<div className="ml-auto flex items-center gap-1">
						<ThemeToggle />
						<Button variant="ghost" size="sm" onPress={() => navigate('/')}>
							玩家中心
						</Button>
					</div>
				</div>
			</header>

			<main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
				{props.children}
			</main>

			<footer className="border-t border-separator/70 py-6">
				<div className="mx-auto max-w-3xl px-4 text-xs text-muted">
					Seatide 玩家中心 · 问卷由运营者发布
				</div>
			</footer>
		</div>
	);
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

	if (state === 'loading') {
		return (
			<PageShell>
				<div className="space-y-4">
					<Skeleton className="h-9 w-64 rounded-xl" />
					<Skeleton className="h-4 w-full max-w-md rounded-lg" />
					{[0, 1, 2].map(index => (
						<Skeleton key={index} className="h-32 rounded-2xl" />
					))}
				</div>
			</PageShell>
		);
	}

	if (state === 'error') {
		const status = errorInfo?.status ?? 0;

		if (status === 401) {
			return (
				<PageShell>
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
				</PageShell>
			);
		}

		return (
			<PageShell>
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
			</PageShell>
		);
	}

	if (state === 'submitted') {
		return (
			<PageShell>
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
			</PageShell>
		);
	}

	if (!fill) return null;

	return (
		<PageShell>
			<section className="space-y-4">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{fill.title}</h1>
					{fill.description && (
						<p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">
							{fill.description}
						</p>
					)}
					<div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
						<Chip size="sm" variant="soft">
							第 {fill.version} 版
						</Chip>
						<span>
							已提交 {fill.submissions_used} / {fill.max_submissions} 次
						</span>
						<span>·</span>
						<span>剩余 {fill.remaining_submissions} 次</span>
					</div>
				</div>

				<SurveyForm
					questions={fill.questions}
					answers={answers}
					errors={errors}
					onChange={(questionID, next) => {
						setAnswers(current => ({ ...current, [questionID]: next }));
						setErrors(current => {
							if (!current[questionID]) return current;
							const copy = { ...current };
							delete copy[questionID];
							return copy;
						});
					}}
					disabled={submitting}
				/>

				<div className="flex flex-wrap items-center justify-between gap-3 pt-2">
					<p className="text-xs text-muted">
						提交后不可修改，请确认内容无误。
					</p>
					<Button onPress={handleSubmit} isPending={submitting} size="lg">
						提交问卷
					</Button>
				</div>
			</section>
		</PageShell>
	);
}
