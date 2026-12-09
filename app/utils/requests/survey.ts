import { delResp, get, patch, post, type Resp } from '~/utils/requests';

export type SurveyVisibility = 'site' | 'public';
export type SurveySkin = 'heroui' | 'glass';
export type SurveyQuestionType = 'single' | 'multiple' | 'text';

export const DEFAULT_TEXT_MIN_LENGTH = 0;
export const DEFAULT_TEXT_MAX_LENGTH = 999;
export const MAX_TEXT_QUESTION_REGEX_LENGTH = 500;
export const MAX_TEXT_LENGTH_LIMIT = 5000;

export const SURVEY_REGEX_PRESETS = [
	{
		label: '邮箱',
		pattern: '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'
	},
	{
		label: '中国大陆手机号',
		pattern: '^1[3-9]\\d{9}$'
	}
] as const;

export interface SurveyOption {
	id: string;
	label: string;
	/** 选中后必须补充文本（「其它」）。 */
	other: boolean;
	/** 与其他选项互斥（「以上都不是」）。 */
	exclusive: boolean;
}

export interface SurveyQuestion {
	id: string;
	type: SurveyQuestionType;
	title: string;
	required: boolean;
	/** 文本题的正则校验；空字符串表示未启用。 */
	regex: string;
	/** 文本题在未启用正则时生效的长度范围。 */
	min_length: number;
	max_length: number;
	/** 文本题使用大文本框还是单行输入框。 */
	multiline: boolean;
	/** 文本题没有选项。 */
	options?: SurveyOption[];
}

export interface SurveyAnswer {
	question_id: string;
	option_ids?: string[];
	text?: string;
}

export interface SurveyDetail {
	id: number;
	title: string;
	description: string;
	/** 问卷当前最新版本的发布时间戳（Unix 毫秒）。 */
	current_version: number;
	/** 本响应内容对应的版本快照发布时间戳（Unix 毫秒）。 */
	version: number;
	/** 全部版本发布时间戳（Unix 毫秒），最新在前。 */
	versions: number[];
	visibility: SurveyVisibility;
	max_submissions: number;
	enabled: boolean;
	skin: SurveySkin;
	public_token: string;
	/** 可选的语义化访问别名；null 表示未设置。 */
	slug: string | null;
	questions: SurveyQuestion[];
	created_at: string;
	updated_at: string;
}

export interface SurveyListed {
	id: number;
	title: string;
	description: string;
	version: number;
	visibility: SurveyVisibility;
	max_submissions: number;
	enabled: boolean;
	skin: SurveySkin;
	public_token: string;
	slug: string | null;
	submission_count: number;
	created_at: string;
	updated_at: string;
}

export interface SurveyFill {
	id: number;
	title: string;
	description: string;
	/** 页面加载时固定的版本快照；提交必须回传该版本。 */
	version: number;
	visibility: SurveyVisibility;
	skin: SurveySkin;
	questions: SurveyQuestion[];
	max_submissions: number;
	submissions_used: number;
	remaining_submissions: number;
	can_submit: boolean;
}

export interface SurveySubmission {
	id: number;
	version: number;
	user_id: number | null;
	username: string;
	ip: string;
	answers: SurveyAnswer[];
	submitted_at: string;
}

export interface SurveySubmissionCreated {
	id: number;
	survey_id: number;
	version: number;
	submitted_at: string;
}

export interface SurveyListResponse {
	items: SurveyListed[];
	total: number;
}

export interface SurveySubmissionListResponse {
	items: SurveySubmission[];
	total: number;
}

export interface SurveyOptionInput {
	label: string;
	other?: boolean;
	exclusive?: boolean;
}

export interface SurveyQuestionInput {
	type: SurveyQuestionType;
	title: string;
	required?: boolean;
	regex?: string;
	min_length?: number;
	max_length?: number;
	multiline?: boolean;
	options?: SurveyOptionInput[];
}

export interface SurveyCreateInput {
	title: string;
	description?: string;
	visibility?: SurveyVisibility;
	max_submissions?: number;
	enabled?: boolean;
	skin?: SurveySkin;
	slug?: string;
	questions: SurveyQuestionInput[];
}

export interface SurveyUpdateInput {
	title?: string;
	description?: string;
	visibility?: SurveyVisibility;
	max_submissions?: number;
	enabled?: boolean;
	skin?: SurveySkin;
	/** null 或空字符串删除别名；省略表示不修改。 */
	slug?: string | null;
	questions?: SurveyQuestionInput[];
}

export function listSurveys(params: {
	keyword?: string;
	enabled?: 'true' | 'false';
	limit: number;
	offset: number;
}): Promise<Resp<SurveyListResponse>> {
	return get<SurveyListResponse>('/survey', {
		keyword: params.keyword,
		enabled: params.enabled,
		limit: params.limit,
		offset: params.offset
	});
}

/** 读取问卷详情；version 缺省为当前版本快照。 */
export function getSurvey(id: number, version?: number): Promise<Resp<SurveyDetail>> {
	return get<SurveyDetail>(`/survey/${id}`, version ? { version } : undefined);
}

export function createSurvey(input: SurveyCreateInput): Promise<Resp<SurveyDetail>> {
	return post<SurveyDetail>('/survey', input);
}

/** 内容字段（标题/简介/题目）变更会生成新版本，其余字段只改设置。 */
export function updateSurvey(id: number, input: SurveyUpdateInput): Promise<Resp<SurveyDetail>> {
	return patch<SurveyDetail>(`/survey/${id}`, input);
}

export function deleteSurvey(id: number): Promise<Resp<null>> {
	return delResp<null>(`/survey/${id}`);
}

export function listSurveySubmissions(
	id: number,
	params: { version?: number; limit: number; offset: number }
): Promise<Resp<SurveySubmissionListResponse>> {
	return get<SurveySubmissionListResponse>(`/survey/${id}/submissions`, {
		version: params.version,
		limit: params.limit,
		offset: params.offset
	});
}

/** 软删除一条问卷提交，并释放对应 IP 与账号占用的提交次数。 */
export function deleteSurveySubmission(
	surveyID: number,
	submissionID: number
): Promise<Resp<null>> {
	return delResp<null>(`/survey/${surveyID}/submissions/${submissionID}`);
}

/**
 * 按公开 token 或 slug 读取填写视图。返回的 version 固定本次填写对应的内容；
 * 401 表示站内问卷未登录，这里不触发全局登录跳转，由填写页展示登录引导。
 */
export function getSurveyFill(identifier: string): Promise<Resp<SurveyFill>> {
	return get<SurveyFill>(`/survey/fill/${encodeURIComponent(identifier)}`, undefined, {
		skipAuthRedirect: true
	});
}

export function submitSurvey(
	identifier: string,
	body: { version: number; answers: SurveyAnswer[]; 'cf-turnstile-response': string }
): Promise<Resp<SurveySubmissionCreated>> {
	return post<SurveySubmissionCreated>(
		`/survey/fill/${encodeURIComponent(identifier)}/submissions`,
		body,
		{ skipAuthRedirect: true }
	);
}

export function visibilityText(visibility: SurveyVisibility) {
	return visibility === 'public' ? '所有人可填写' : '仅站内用户';
}

export function surveySkinText(skin: SurveySkin) {
	return skin === 'glass' ? '玻璃' : 'HeroUI';
}

export function questionTypeText(type: SurveyQuestionType) {
	switch (type) {
		case 'single':
			return '单选';
		case 'multiple':
			return '多选';
		case 'text':
			return '文本';
		default:
			return '';
	}
}

/** 公开填写链接（hash 路由下的站内地址）。 */
export function surveyPublicUrl(identifier: string) {
	return `${window.location.origin}/#/survey/${encodeURIComponent(identifier)}`;
}
