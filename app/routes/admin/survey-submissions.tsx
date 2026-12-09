import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Label, ListBox, Select, Table } from '@heroui/react';
import { ArrowLeftIcon, ClipboardListIcon, EyeIcon } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import {
	PaginationBar,
	SectionCard,
	TableSkeletonRows
} from '~/components/admin/admin-ui';
import {
	getSurvey,
	listSurveySubmissions,
	type SurveyDetail,
	type SurveyQuestion,
	type SurveySubmission
} from '~/utils/requests/survey';
import { Times } from '~/utils/times';

const PAGE_SIZE = 10;

/** 版本号是发布时间戳（Unix 毫秒），统一按本地时间展示。 */
function versionLabel(version: number) {
	return Times.formatDate(version);
}

function AnswersView(props: { submission: SurveySubmission; questions: SurveyQuestion[] }) {
	const { submission, questions } = props;

	if (submission.answers.length === 0) {
		return <p className="text-xs text-muted">（没有答案）</p>;
	}

	return (
		<ul className="space-y-1.5 text-sm">
			{submission.answers.map(answer => {
				const question = questions.find(item => item.id === answer.question_id);
				const labels = (answer.option_ids ?? []).map(
					id => question?.options?.find(option => option.id === id)?.label ?? id
				);

				return (
					<li key={answer.question_id} className="flex flex-wrap gap-x-1">
						<span className="text-muted">
							{question?.title ?? answer.question_id}：
						</span>
						{labels.length > 0 && <span>{labels.join('、')}</span>}
						{answer.text && <span className="text-muted">（{answer.text}）</span>}
						{labels.length === 0 && !answer.text && (
							<span className="text-muted">未填写</span>
						)}
					</li>
				);
			})}
		</ul>
	);
}

export default function AdminSurveySubmissionsPage() {
	const { id } = useParams();
	const navigate = useNavigate();
	const surveyID = Number(id);
	const hasValidSurveyID = Number.isSafeInteger(surveyID) && surveyID > 0;

	const [survey, setSurvey] = useState<SurveyDetail | null>(null);
	const [surveyLoading, setSurveyLoading] = useState(true);
	const [surveyError, setSurveyError] = useState<string | null>(null);

	const [submissions, setSubmissions] = useState<SurveySubmission[]>([]);
	const [submissionsTotal, setSubmissionsTotal] = useState(0);
	const [submissionsPage, setSubmissionsPage] = useState(0);
	const [submissionsVersion, setSubmissionsVersion] = useState('all');
	const [submissionsLoading, setSubmissionsLoading] = useState(true);
	const [submissionsError, setSubmissionsError] = useState<string | null>(null);
	const [versionQuestions, setVersionQuestions] = useState<Record<number, SurveyQuestion[]>>({});
	const [selectedSubmission, setSelectedSubmission] = useState<SurveySubmission | null>(null);
	const versionCache = useRef<Record<number, SurveyQuestion[]>>({});

	useEffect(() => {
		if (!hasValidSurveyID) {
			setSurvey(null);
			setSurveyError('问卷编号无效');
			setSurveyLoading(false);
			return;
		}

		let cancelled = false;
		versionCache.current = {};
		setSurvey(null);
		setSurveyError(null);
		setSurveyLoading(true);
		setSubmissions([]);
		setSubmissionsTotal(0);
		setSubmissionsPage(0);
		setSubmissionsVersion('all');
		setVersionQuestions({});
		setSelectedSubmission(null);

		void getSurvey(surveyID).then(result => {
			if (cancelled) return;
			if (result.data) setSurvey(result.data);
			else setSurveyError(result.error);
			setSurveyLoading(false);
		});

		return () => {
			cancelled = true;
		};
	}, [hasValidSurveyID, surveyID]);

	const ensureVersionQuestions = useCallback(
		async (versions: number[]) => {
			const pending = [...new Set(versions)].filter(
				version => versionCache.current[version] === undefined
			);
			if (pending.length === 0) return;

			const results = await Promise.all(
				pending.map(version => getSurvey(surveyID, version))
			);
			const next = { ...versionCache.current };
			results.forEach((result, index) => {
				if (result.data) next[pending[index]] = result.data.questions;
			});
			versionCache.current = next;
			setVersionQuestions(next);
		},
		[surveyID]
	);

	useEffect(() => {
		if (!survey) return;

		let cancelled = false;
		setSubmissionsLoading(true);
		setSubmissionsError(null);

		const version = submissionsVersion === 'all' ? undefined : Number(submissionsVersion);

		void listSurveySubmissions(survey.id, {
			version,
			limit: PAGE_SIZE,
			offset: submissionsPage * PAGE_SIZE
		}).then(result => {
			if (cancelled) return;
			setSubmissionsLoading(false);

			if (result.data) {
				const items = result.data.items ?? [];
				setSubmissions(items);
				setSubmissionsTotal(result.data.total);
				void ensureVersionQuestions(items.map(item => item.version));
			} else {
				setSubmissions([]);
				setSubmissionsTotal(0);
				setSubmissionsError(result.error);
			}
		});

		return () => {
			cancelled = true;
		};
	}, [ensureVersionQuestions, submissionsPage, submissionsVersion, survey]);

	const description = survey
		? `当前版本发布于 ${versionLabel(survey.current_version)} · 每人最多提交 ${survey.max_submissions} 次 · 登录用户按账号、匿名访客按 IP 计数`
		: undefined;

	return (
		<>
			<PageHeader
				icon={<ClipboardListIcon />}
				title="提交记录"
				info={
					<>
						<p>独立查看某份问卷的提交记录，按提交时间分页展示。</p>
						<p>
							登录用户按账号、匿名访客按 IP 计算提交次数；切换问卷版本只会筛选对应版本的记录。
						</p>
					</>
				}
				actions={
					<Button variant="secondary" onPress={() => navigate('/admin/surveys')}>
						<ArrowLeftIcon className="size-4" />
						返回问卷
					</Button>
				}
			/>

			<SectionCard
				title={survey?.title ?? '问卷提交记录'}
				description={description}
				actions={
					survey && survey.versions.length > 1 ? (
						<Select
							className="w-40"
							value={submissionsVersion}
							onChange={value => {
								setSubmissionsVersion(String(value));
								setSubmissionsPage(0);
							}}
						>
							<Label>版本</Label>
							<Select.Trigger>
								<Select.Value />
								<Select.Indicator />
							</Select.Trigger>
							<Select.Popover>
								<ListBox>
									<ListBox.Item id="all" textValue="全部版本">
										全部版本
										<ListBox.ItemIndicator />
									</ListBox.Item>
									{survey.versions.map(version => (
										<ListBox.Item
											key={version}
											id={String(version)}
											textValue={versionLabel(version)}
										>
											{versionLabel(version)}
											<ListBox.ItemIndicator />
										</ListBox.Item>
									))}
								</ListBox>
							</Select.Popover>
						</Select>
					) : undefined
				}
				bodyClassName="space-y-4"
			>
				{surveyError ? (
					<EmptyState
						title="无法加载问卷"
						description={surveyError}
						className="border-0 bg-transparent py-8"
					/>
				) : (
					<>
						<Table>
							<Table.ScrollContainer>
								<Table.Content
									aria-label={`${survey?.title ?? '问卷'}提交记录`}
									className="min-w-[760px]"
								>
									<Table.Header>
										<Table.Column isRowHeader id="submitted_at">
											提交时间
										</Table.Column>
										<Table.Column id="submitter">填写者</Table.Column>
										<Table.Column id="ip">IP</Table.Column>
										<Table.Column id="version">版本</Table.Column>
										<Table.Column id="answers">答案</Table.Column>
									</Table.Header>
									<Table.Body
										renderEmptyState={() => (
											<EmptyState
												title={
													submissionsError
														? '无法加载提交记录'
														: '还没有提交'
												}
												description={
													submissionsError ??
													'把填写链接发给填写者后，提交会出现在这里。'
												}
												className="border-0 bg-transparent py-8"
											/>
										)}
									>
										{surveyLoading || submissionsLoading ? (
											<TableSkeletonRows columns={5} />
										) : (
											submissions.map(submission => (
												<Table.Row key={submission.id} id={submission.id}>
													<Table.Cell>
														<span
															title={Times.formatDate(
																submission.submitted_at
															)}
															className="whitespace-nowrap text-sm"
														>
															{Times.formatDate(
																submission.submitted_at
															)}
														</span>
													</Table.Cell>
													<Table.Cell>
														<span className="whitespace-nowrap text-sm font-medium">
															{submission.user_id
																? submission.username ||
																	`用户 #${submission.user_id}`
																: '匿名访客'}
														</span>
													</Table.Cell>
													<Table.Cell>
														<span className="whitespace-nowrap font-mono text-xs text-muted">
															{submission.ip || '未知'}
														</span>
													</Table.Cell>
													<Table.Cell>
														<span
															title={`Unix 毫秒时间戳：${submission.version}`}
															className="whitespace-nowrap text-sm"
														>
															{versionLabel(submission.version)}
														</span>
													</Table.Cell>
													<Table.Cell>
														<Button
															size="sm"
															variant="secondary"
															onPress={() => setSelectedSubmission(submission)}
														>
															<EyeIcon className="size-3.5" />
															查看答案
														</Button>
													</Table.Cell>
												</Table.Row>
											))
										)}
									</Table.Body>
								</Table.Content>
							</Table.ScrollContainer>
						</Table>

						<PaginationBar
							page={submissionsPage}
							pageSize={PAGE_SIZE}
							total={submissionsTotal}
							onPageChange={setSubmissionsPage}
						/>
					</>
				)}
			</SectionCard>

			<Dialog
				open={selectedSubmission !== null}
				onOpenChange={open => {
					if (!open) setSelectedSubmission(null);
				}}
				title="提交答案"
				description={
					selectedSubmission
						? `${Times.formatDate(selectedSubmission.submitted_at)} · ${
								selectedSubmission.user_id
									? selectedSubmission.username ||
										`用户 #${selectedSubmission.user_id}`
									: '匿名访客'
							} · 版本 ${versionLabel(selectedSubmission.version)} · IP ${
								selectedSubmission.ip || '未知'
							}`
						: undefined
				}
				size="lg"
				footer={
					<Button variant="secondary" onPress={() => setSelectedSubmission(null)}>
						关闭
					</Button>
				}
			>
				{selectedSubmission && (
					<AnswersView
						submission={selectedSubmission}
						questions={versionQuestions[selectedSubmission.version] ?? []}
					/>
				)}
			</Dialog>
		</>
	);
}
