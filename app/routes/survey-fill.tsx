import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router';
import type { MetaArgs } from 'react-router';
import { toast } from '~/utils/toast';
import { UserContext } from '~/contexts/user';
import { Auth } from '~/utils/auth';
import type { User } from '~/types/User';
import {
	emptyAnswerMap,
	countAnswered,
	validateAnswers,
	validateQuestionAnswer,
	type AnswerMap,
	type AnswerState,
	type SurveyError
} from '~/components/survey/survey-model';
import {
	HerouiSurveyError,
	HerouiSurveyForm,
	HerouiSurveyOutcome
} from '~/components/survey/heroui-survey';
import {
	GlassSurveyError,
	GlassSurveyForm,
	GlassSurveyOutcome
} from '~/components/survey/glass-survey';
import SurveyLoading from '~/components/survey/survey-loading';
import { SurveySessionContext } from '~/components/survey/survey-navbar';
import { buildLoginPath } from '~/utils/login-redirect';
import {
	getSurveyFill,
	submitSurvey,
	type SurveyFill,
	type SurveySubmissionCreated
} from '~/utils/requests/survey';

export function meta({}: MetaArgs) {
	return [
		{ title: '填写问卷 - Seatide 玩家中心' },
		{ name: 'description', content: '填写 Seatide 问卷。' }
	];
}

type PageState = 'loading' | 'ready' | 'submitted' | 'error';

/** 一套皮肤：失败、结果、填写三种界面。加载态皮肤未知，两种问卷共用骨架。 */
const SURVEY_KITS = {
	heroui: {
		Error: HerouiSurveyError,
		Outcome: HerouiSurveyOutcome,
		Form: HerouiSurveyForm
	},
	glass: {
		Error: GlassSurveyError,
		Outcome: GlassSurveyOutcome,
		Form: GlassSurveyForm
	}
} as const;

export default function SurveyFillPage() {
	const { token = '' } = useParams();
	const navigate = useNavigate();

	const [state, setState] = useState<PageState>('loading');
	const [fill, setFill] = useState<SurveyFill | null>(null);
	const [errorInfo, setErrorInfo] = useState<SurveyError | null>(null);
	const [answers, setAnswers] = useState<AnswerMap>({});
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [submitting, setSubmitting] = useState(false);
	const [turnstileToken, setTurnstileToken] = useState('');
	const [turnstileResetKey, setTurnstileResetKey] = useState(0);
	const [created, setCreated] = useState<SurveySubmissionCreated | null>(null);
	const [viewer, setViewer] = useState<User | null>(null);
	const [identityReady, setIdentityReady] = useState(false);
	const hasUnsubmittedAnswers =
		state === 'ready' && fill !== null && countAnswered(fill.questions, answers) > 0;

	const blocker = useBlocker(
		({ currentLocation, nextLocation }) =>
			hasUnsubmittedAnswers &&
			(currentLocation.pathname !== nextLocation.pathname ||
				currentLocation.search !== nextLocation.search)
	);

	const load = useCallback(async () => {
		setState('loading');
		setTurnstileToken('');
		setTurnstileResetKey(key => key + 1);
		const result = await getSurveyFill(token);
		if (result.data) {
			const view = result.data;
			setFill(view);
			// 填写页只把内容保存在当前页面内存中，换页或重载后重新加载最新版本。
			setAnswers(emptyAnswerMap(view.questions));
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

	// 填写已绑定到本次加载的版本；重载会重新取得最新版本，因此离开前要求确认。
	useEffect(() => {
		if (!hasUnsubmittedAnswers) return;

		const confirmReload = (event: BeforeUnloadEvent) => {
			event.preventDefault();
			event.returnValue = '';
		};
		window.addEventListener('beforeunload', confirmReload);
		return () => window.removeEventListener('beforeunload', confirmReload);
	}, [hasUnsubmittedAnswers]);

	useEffect(() => {
		if (blocker.state !== 'blocked') return;

		if (window.confirm('你有尚未提交的问卷内容，离开后将会丢失。确定要离开吗？')) {
			blocker.proceed();
		} else {
			blocker.reset();
		}
	}, [blocker]);

	// 公开问卷允许游客填写；这里的身份查询不能触发全局 401 登录跳转。
	useEffect(() => {
		let active = true;
		Auth.getUser({ skipAuthRedirect: true }).then(user => {
			if (!active) return;
			setViewer(user);
			setIdentityReady(true);
		});
		return () => {
			active = false;
		};
	}, []);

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

		if (!turnstileToken) {
			toast.warning('请先完成人机验证');
			document
				.getElementById('survey-turnstile')
				?.scrollIntoView({ behavior: 'smooth', block: 'center' });
			return;
		}

		setSubmitting(true);
		const response = await submitSurvey(token, {
			version: fill.version,
			answers: result.answers,
			'cf-turnstile-response': turnstileToken
		});
		setSubmitting(false);
		setTurnstileToken('');
		setTurnstileResetKey(key => key + 1);

		if (response.data) {
			setCreated(response.data);
			setState('submitted');
			setErrors({});
			window.scrollTo({ top: 0, behavior: 'smooth' });
			return;
		}

		toast.danger(response.error);
	}

	function setQuestionAnswerError(questionID: string, next: AnswerState, force: boolean) {
		if (!fill) return;
		const question = fill.questions.find(item => item.id === questionID);
		const error = question ? validateQuestionAnswer(question, next) : null;

		setErrors(current => {
			if (!force && !current[questionID]) return current;
			if (error) {
				return current[questionID] === error
					? current
					: { ...current, [questionID]: error };
			}
			if (!current[questionID]) return current;
			const copy = { ...current };
			delete copy[questionID];
			return copy;
		});
	}

	function changeAnswer(questionID: string, next: AnswerState) {
		setAnswers(current => ({ ...current, [questionID]: next }));
		setQuestionAnswerError(questionID, next, false);
	}

	function validateAnswer(questionID: string, next: AnswerState) {
		setQuestionAnswerError(questionID, next, true);
	}

	const Kit = SURVEY_KITS[fill?.skin === 'glass' ? 'glass' : 'heroui'];
	const backToCenter = () => navigate('/');

	let content: ReactNode = null;
	if (state === 'loading') {
		content = <SurveyLoading />;
	} else if (state === 'error') {
		content = (
			<Kit.Error
				error={errorInfo}
				onLogin={() => navigate(buildLoginPath(`/survey/${token}`))}
				onRetry={() => void load()}
				backToCenter={backToCenter}
			/>
		);
	} else if (state === 'submitted') {
		content = <Kit.Outcome fill={fill} created={created} backToCenter={backToCenter} />;
	} else if (fill) {
		content = (
			<Kit.Form
				fill={fill}
				answers={answers}
				errors={errors}
				onChange={changeAnswer}
				onValidate={validateAnswer}
				onSubmit={() => void handleSubmit()}
				submitting={submitting}
				turnstileToken={turnstileToken}
				onTurnstileToken={setTurnstileToken}
				turnstileResetKey={turnstileResetKey}
			/>
		);
	}

	return (
		<SurveySessionContext.Provider
			value={{
				onLoggedOut: () => setViewer(null),
				logoutStays: fill?.visibility === 'public',
				identityReady
			}}
		>
			<UserContext.Provider value={viewer}>{content}</UserContext.Provider>
		</SurveySessionContext.Provider>
	);
}
