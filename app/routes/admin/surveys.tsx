import { useCallback, useEffect, useRef, useState } from 'react';
import {
	Button,
	Card,
	Chip,
	Label,
	ListBox,
	SearchField,
	Select,
	Spinner,
	Table
} from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	ClipboardListIcon,
	PlusIcon,
	RefreshCwIcon
} from 'lucide-react';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import { PaginationBar, TableSkeletonRows } from '~/components/admin/admin-ui';
import SurveyEditor, {
	createEmptyDraft,
	draftFromDetail,
	questionsToInput,
	validateDraft,
	type SurveyDraft
} from '~/components/admin/survey-editor';
import {
	createSurvey,
	deleteSurvey,
	getSurvey,
	listSurveySubmissions,
	listSurveys,
	surveyPublicUrl,
	surveySkinText,
	updateSurvey,
	visibilityText,
	type SurveyDetail,
	type SurveyListed,
	type SurveyQuestion,
	type SurveySubmission,
	type SurveyUpdateInput
} from '~/utils/requests/survey';
import { Times } from '~/utils/times';

const PAGE_SIZE = 10;
const SUBMISSION_PAGE_SIZE = 10;

/** 操作列统一使用文字按钮，外观接近超链接。 */
const ACTION_LINK =
	'inline-flex cursor-pointer items-center rounded-sm text-sm text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:underline focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';
const ACTION_LINK_DANGER =
	'inline-flex cursor-pointer items-center rounded-sm text-sm text-danger underline-offset-4 transition-colors hover:underline focus-visible:underline focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

type EnabledFilter = 'all' | 'true' | 'false';
type EditorMode = 'create' | 'edit';

/** 题目签名用于判断编辑内容是否真的变化，避免产生无意义的新版本。 */
function questionsSignature(
	questions: Array<{
		type: string;
		title: string;
		required?: boolean;
		options?: Array<{ label: string; other?: boolean; exclusive?: boolean }>;
	}>
) {
	return JSON.stringify(
		questions.map(question => [
			question.type,
			question.title.trim(),
			!!question.required,
			(question.options ?? []).map(option => [
				option.label.trim(),
				!!option.other,
				!!option.exclusive
			])
		])
	);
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

export default function AdminSurveysPage() {
	const [rows, setRows] = useState<SurveyListed[]>([]);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(0);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [enabledFilter, setEnabledFilter] = useState<EnabledFilter>('all');
	const [keywordSearch, setKeywordSearch] = useState('');
	const [keyword, setKeyword] = useState('');
	const [togglingId, setTogglingId] = useState<number | null>(null);
	const [copiedId, setCopiedId] = useState<number | null>(null);

	const [editorOpen, setEditorOpen] = useState(false);
	const [editorMode, setEditorMode] = useState<EditorMode>('create');
	const [editorLoading, setEditorLoading] = useState(false);
	const [hint, setHint] = useState('');
	const [original, setOriginal] = useState<SurveyDetail | null>(null);
	const [draft, setDraft] = useState<SurveyDraft>(createEmptyDraft);
	const [saving, setSaving] = useState(false);

	const [submissionsTarget, setSubmissionsTarget] = useState<SurveyListed | null>(null);
	const [submissions, setSubmissions] = useState<SurveySubmission[]>([]);
	const [submissionsTotal, setSubmissionsTotal] = useState(0);
	const [submissionsPage, setSubmissionsPage] = useState(0);
	const [submissionsVersion, setSubmissionsVersion] = useState<'all' | string>('all');
	const [submissionsLoading, setSubmissionsLoading] = useState(false);
	const [versionQuestions, setVersionQuestions] = useState<Record<number, SurveyQuestion[]>>({});
	const versionCache = useRef<Record<number, SurveyQuestion[]>>({});

	const [deleteTarget, setDeleteTarget] = useState<SurveyListed | null>(null);
	const [deleteLoading, setDeleteLoading] = useState(false);

	const fetchList = useCallback(
		async (silent = false) => {
			if (!silent) setLoading(true);
			const result = await listSurveys({
				keyword: keyword || undefined,
				enabled: enabledFilter === 'all' ? undefined : enabledFilter,
				limit: PAGE_SIZE,
				offset: page * PAGE_SIZE
			});
			if (result.data) {
				setRows(result.data.items ?? []);
				setTotal(result.data.total);
			} else {
				toast.danger(result.error);
			}
			setLoading(false);
		},
		[page, keyword, enabledFilter]
	);

	useEffect(() => {
		fetchList();
	}, [fetchList]);

	// 关键词输入做 300ms 防抖，避免每输入一个字符都查询一次。
	useEffect(() => {
		const timer = window.setTimeout(() => {
			setKeyword(keywordSearch.trim());
			setPage(0);
		}, 300);
		return () => window.clearTimeout(timer);
	}, [keywordSearch]);

	const ensureVersionQuestions = useCallback(async (surveyID: number, versions: number[]) => {
		const pending = [...new Set(versions)].filter(
			version => versionCache.current[version] === undefined
		);
		if (pending.length === 0) return;

		const results = await Promise.all(pending.map(version => getSurvey(surveyID, version)));
		const next = { ...versionCache.current };
		results.forEach((result, index) => {
			if (result.data) next[pending[index]] = result.data.questions;
		});
		versionCache.current = next;
		setVersionQuestions(next);
	}, []);

	useEffect(() => {
		if (!submissionsTarget) return;

		let cancelled = false;
		const surveyID = submissionsTarget.id;
		const version = submissionsVersion === 'all' ? 0 : Number(submissionsVersion);

		(async () => {
			setSubmissionsLoading(true);
			const result = await listSurveySubmissions(surveyID, {
				version: version || undefined,
				limit: SUBMISSION_PAGE_SIZE,
				offset: submissionsPage * SUBMISSION_PAGE_SIZE
			});
			if (cancelled) return;
			setSubmissionsLoading(false);

			if (result.data) {
				const items = result.data.items ?? [];
				setSubmissions(items);
				setSubmissionsTotal(result.data.total);
				void ensureVersionQuestions(
					surveyID,
					items.map(item => item.version)
				);
			} else {
				toast.danger(result.error);
			}
		})();

		return () => {
			cancelled = true;
		};
	}, [submissionsTarget, submissionsPage, submissionsVersion, ensureVersionQuestions]);

	function openCreate() {
		setEditorMode('create');
		setHint('');
		setOriginal(null);
		setDraft(createEmptyDraft());
		setEditorOpen(true);
	}

	async function openEdit(row: SurveyListed) {
		setEditorMode('edit');
		setHint('');
		setOriginal(null);
		setDraft(createEmptyDraft());
		setEditorOpen(true);
		setEditorLoading(true);

		const result = await getSurvey(row.id);
		setEditorLoading(false);
		if (result.data) {
			setOriginal(result.data);
			setDraft(draftFromDetail(result.data));
			setHint(
				result.data.current_version > 1
					? `当前为第 ${result.data.current_version} 版；只有标题、简介或题目发生实际变化才会生成第 ${result.data.current_version + 1} 版。`
					: '只有标题、简介或题目发生实际变化才会生成新版本；仅改设置不会升版本。'
			);
		} else {
			toast.danger(result.error);
			setEditorOpen(false);
		}
	}

	async function handleSave() {
		const error = validateDraft(draft);
		if (error) {
			toast.danger(error);
			return;
		}

		setSaving(true);

		if (editorMode === 'create') {
			const result = await createSurvey({
				title: draft.title.trim(),
				description: draft.description.trim(),
				visibility: draft.visibility,
				skin: draft.skin,
				max_submissions: draft.maxSubmissions,
				enabled: draft.enabled,
				questions: questionsToInput(draft.questions)
			});
			setSaving(false);

			if (result.error !== null) {
				toast.danger(result.error);
				return;
			}
			toast.success('问卷已创建，可以复制填写链接发给填写者');
			setEditorOpen(false);
			setPage(0);
			void fetchList(true);
			return;
		}

		if (!original) {
			setSaving(false);
			toast.danger('问卷内容尚未加载完成');
			return;
		}

		const questions = questionsToInput(draft.questions);
		const input: SurveyUpdateInput = {};
		const title = draft.title.trim();
		const description = draft.description.trim();

		if (title !== original.title) input.title = title;
		if (description !== original.description) input.description = description;
		if (questionsSignature(questions) !== questionsSignature(original.questions)) {
			input.questions = questions;
		}
		if (draft.visibility !== original.visibility) input.visibility = draft.visibility;
		if (draft.skin !== original.skin) input.skin = draft.skin;
		if (draft.maxSubmissions !== original.max_submissions) {
			input.max_submissions = draft.maxSubmissions;
		}
		if (draft.enabled !== original.enabled) input.enabled = draft.enabled;

		if (Object.keys(input).length === 0) {
			setSaving(false);
			toast.info('没有需要保存的修改');
			setEditorOpen(false);
			return;
		}

		const result = await updateSurvey(original.id, input);
		setSaving(false);

		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}

		const contentChanged =
			input.title !== undefined ||
			input.description !== undefined ||
			input.questions !== undefined;
		toast.success(contentChanged ? '问卷已更新，内容变更已生成新版本' : '问卷设置已更新');
		setEditorOpen(false);
		void fetchList(true);
	}

	function openSubmissions(row: SurveyListed) {
		versionCache.current = {};
		setVersionQuestions({});
		setSubmissions([]);
		setSubmissionsTotal(0);
		setSubmissionsPage(0);
		setSubmissionsVersion('all');
		setSubmissionsTarget(row);
	}

	async function handleToggleEnabled(row: SurveyListed) {
		setTogglingId(row.id);
		const result = await updateSurvey(row.id, { enabled: !row.enabled });
		setTogglingId(null);
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success(row.enabled ? '问卷已停用' : '问卷已启用');
		void fetchList(true);
	}

	async function copyLink(token: string, rowId: number) {
		try {
			await navigator.clipboard.writeText(surveyPublicUrl(token));
			toast.success('填写链接已复制');
			setCopiedId(rowId);
			window.setTimeout(
				() => setCopiedId(current => (current === rowId ? null : current)),
				2000
			);
		} catch {
			toast.danger('复制失败，请手动选择链接复制');
		}
	}

	async function handleDelete() {
		if (!deleteTarget) return;
		setDeleteLoading(true);
		const result = await deleteSurvey(deleteTarget.id);
		setDeleteLoading(false);

		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}

		toast.success('问卷已删除');
		setDeleteTarget(null);
		if (rows.length === 1 && page > 0) setPage(page - 1);
		else void fetchList(true);
	}

	return (
		<>
			<PageHeader
				icon={<ClipboardListIcon />}
				title="问卷"
				info={
					<>
						<p>
							创建问卷后，把「填写链接」发给填写者即可收集回答。链接中的
							token 不可猜测，站内问卷还要求先登录。
						</p>
						<p>
							问卷是版本化的：只有标题、简介或题目发生实际变化才会生成新版本，历史版本永久保留；已打开的填写页按加载时的版本提交。
						</p>
						<p>
							最大提交次数按填写者计算：登录用户按账号、匿名访客按 IP。删除问卷为软删除，提交记录保留在数据库中。
						</p>
					</>
				}
				actions={
					<>
						<Button
							variant="secondary"
							onPress={async () => {
								setRefreshing(true);
								await fetchList(true);
								setRefreshing(false);
							}}
							isDisabled={refreshing}
						>
							<RefreshCwIcon className={refreshing ? 'size-4 animate-spin' : 'size-4'} />
							刷新
						</Button>
						<Button onPress={openCreate}>
							<PlusIcon className="size-4" />
							新建问卷
						</Button>
					</>
				}
			/>

			<div className="space-y-4">
				<div className="flex flex-wrap items-center gap-3">
					<SearchField
						value={keywordSearch}
						onChange={setKeywordSearch}
						className="w-full sm:w-64"
					>
						<Label>搜索问卷标题</Label>
						<SearchField.Group>
							<SearchField.SearchIcon />
							<SearchField.Input placeholder="输入问卷标题…" />
							<SearchField.ClearButton />
						</SearchField.Group>
					</SearchField>
					<Select
						className="w-36"
						value={enabledFilter}
						onChange={value => {
							setEnabledFilter(String(value) as EnabledFilter);
							setPage(0);
						}}
					>
						<Label>状态</Label>
						<Select.Trigger>
							<Select.Value />
							<Select.Indicator />
						</Select.Trigger>
						<Select.Popover>
							<ListBox>
								<ListBox.Item id="all" textValue="全部">
									全部
									<ListBox.ItemIndicator />
								</ListBox.Item>
								<ListBox.Item id="true" textValue="启用中">
									启用中
									<ListBox.ItemIndicator />
								</ListBox.Item>
								<ListBox.Item id="false" textValue="已停用">
									已停用
									<ListBox.ItemIndicator />
								</ListBox.Item>
							</ListBox>
						</Select.Popover>
					</Select>
				</div>

				<Table>
					<Table.ScrollContainer>
						<Table.Content aria-label="问卷列表" className="min-w-[1000px]">
							<Table.Header>
								<Table.Column isRowHeader id="title">
									问卷
								</Table.Column>
								<Table.Column id="visibility">可见范围</Table.Column>
								<Table.Column id="status">状态</Table.Column>
								<Table.Column id="submissions">提交</Table.Column>
								<Table.Column id="version">版本</Table.Column>
								<Table.Column id="updated_at">更新</Table.Column>
								<Table.Column id="actions">操作</Table.Column>
							</Table.Header>
							<Table.Body
								renderEmptyState={() => (
									<EmptyState
										title="还没有问卷"
										description={
											keyword || enabledFilter !== 'all'
												? '尝试调整搜索关键词或状态筛选。'
												: '创建第一份问卷后，把填写链接发给填写者。'
										}
										className="border-0 bg-transparent py-8"
									/>
								)}
							>
								{loading ? (
									<TableSkeletonRows columns={7} />
								) : (
									rows.map(row => (
										<Table.Row key={row.id} id={row.id}>
											<Table.Cell>
												<div className="min-w-0">
													<div className="text-sm font-medium">{row.title}</div>
													{row.description && (
														<div className="mt-0.5 line-clamp-1 max-w-72 text-xs text-muted">
															{row.description}
														</div>
													)}
												</div>
											</Table.Cell>
											<Table.Cell>
												<div className="flex flex-wrap items-center gap-1.5">
													<Chip
														size="sm"
														variant="soft"
														color={
															row.visibility === 'public'
																? 'accent'
																: 'default'
														}
													>
														{visibilityText(row.visibility)}
													</Chip>
													<Chip
														size="sm"
														variant="soft"
														color={row.skin === 'glass' ? 'warning' : 'default'}
													>
														{surveySkinText(row.skin)}
													</Chip>
												</div>
											</Table.Cell>
											<Table.Cell>
												<Chip
													size="sm"
													variant="soft"
													color={row.enabled ? 'success' : 'default'}
												>
													{row.enabled ? '启用中' : '已停用'}
												</Chip>
											</Table.Cell>
											<Table.Cell>
												<span className="text-sm">
													{row.submission_count} 份 · 每人最多{' '}
													{row.max_submissions} 次
												</span>
											</Table.Cell>
											<Table.Cell>
												<span className="text-sm">第 {row.version} 版</span>
											</Table.Cell>
											<Table.Cell>
												<span
													title={Times.formatDate(row.updated_at)}
													className="text-sm"
												>
													{Times.formatDate(row.updated_at, 'YYYY-MM-DD')}
												</span>
											</Table.Cell>
											<Table.Cell>
												<div className="flex flex-wrap items-center gap-3">
													<a
														href={surveyPublicUrl(row.public_token)}
														target="_blank"
														rel="noreferrer"
														aria-label="查看问卷"
														className={ACTION_LINK}
													>
														查看
													</a>
													<button
														type="button"
														onClick={() => openSubmissions(row)}
														className={ACTION_LINK}
													>
														提交记录
													</button>
													<button
														type="button"
														onClick={() => void openEdit(row)}
														className={ACTION_LINK}
													>
														编辑
													</button>
													<button
														type="button"
														onClick={() =>
															void copyLink(row.public_token, row.id)
														}
														className={ACTION_LINK}
													>
														{copiedId === row.id ? '已复制' : '复制链接'}
													</button>
													<button
														type="button"
														disabled={
															togglingId !== null && togglingId !== row.id
														}
														onClick={() => void handleToggleEnabled(row)}
														className={ACTION_LINK}
													>
														{togglingId === row.id
															? '处理中…'
															: row.enabled
																? '停用'
																: '启用'}
													</button>
													<button
														type="button"
														onClick={() => setDeleteTarget(row)}
														className={ACTION_LINK_DANGER}
													>
														删除
													</button>
												</div>
											</Table.Cell>
										</Table.Row>
									))
								)}
							</Table.Body>
						</Table.Content>
					</Table.ScrollContainer>
				</Table>

				<PaginationBar
					page={page}
					pageSize={PAGE_SIZE}
					total={total}
					onPageChange={setPage}
				/>
			</div>

			<Dialog
				open={editorOpen}
				onOpenChange={open => {
					if (!open && !saving) setEditorOpen(false);
				}}
				title={editorMode === 'create' ? '新建问卷' : '编辑问卷'}
				description={hint || '创建后把填写链接发给填写者即可收集回答。'}
				size="2xl"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setEditorOpen(false)}
							isDisabled={saving}
						>
							取消
						</Button>
						<Button
							onPress={() => void handleSave()}
							isPending={saving}
							isDisabled={editorLoading}
						>
							{editorMode === 'create' ? '创建问卷' : '保存修改'}
						</Button>
					</>
				}
			>
				{editorLoading ? (
					<div className="flex min-h-32 items-center justify-center">
						<Spinner size="md" color="current" className="text-muted" aria-label="加载中" />
					</div>
				) : (
					<SurveyEditor
						draft={draft}
						onChange={setDraft}
						disabled={saving}
					/>
				)}
			</Dialog>

			<Dialog
				open={submissionsTarget !== null}
				onOpenChange={open => {
					if (!open) setSubmissionsTarget(null);
				}}
				title={`提交记录${submissionsTarget ? ` · ${submissionsTarget.title}` : ''}`}
				description={
					submissionsTarget
						? `每人最多提交 ${submissionsTarget.max_submissions} 次；登录用户按账号、匿名访客按 IP 计数。`
						: undefined
				}
				size="2xl"
				footer={
					<Button variant="tertiary" onPress={() => setSubmissionsTarget(null)}>
						关闭
					</Button>
				}
			>
				<div className="flex flex-col gap-3">
					{submissionsTarget && submissionsTarget.version > 1 && (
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
									{Array.from(
										{ length: submissionsTarget.version },
										(_, index) => index + 1
									).map(version => (
										<ListBox.Item
											key={version}
											id={String(version)}
											textValue={`第 ${version} 版`}
										>
											第 {version} 版
											<ListBox.ItemIndicator />
										</ListBox.Item>
									))}
								</ListBox>
							</Select.Popover>
						</Select>
					)}

					{submissionsLoading ? (
						<div className="flex min-h-32 items-center justify-center">
							<Spinner
								size="md"
								color="current"
								className="text-muted"
								aria-label="加载中"
							/>
						</div>
					) : submissions.length === 0 ? (
						<EmptyState
							title="还没有提交"
							description="把填写链接发给填写者后，提交会出现在这里。"
							className="py-8"
						/>
					) : (
						<div className="flex flex-col gap-2">
							{submissions.map(submission => (
								<Card
									key={submission.id}
									className="border border-border/70 bg-surface-secondary"
								>
									<Card.Content className="flex flex-col gap-2 p-3">
										<div className="flex flex-wrap items-center gap-2 text-xs text-muted">
											<Chip size="sm" variant="soft">
												第 {submission.version} 版
											</Chip>
											<span className="text-sm font-medium text-foreground">
												{submission.user_id
													? submission.username ||
														`用户 #${submission.user_id}`
													: '匿名访客'}
											</span>
											<span>IP {submission.ip || '未知'}</span>
											<span>
												{Times.formatDate(submission.submitted_at)}
											</span>
										</div>
										<AnswersView
											submission={submission}
											questions={versionQuestions[submission.version] ?? []}
										/>
									</Card.Content>
								</Card>
							))}
						</div>
					)}

					<PaginationBar
						page={submissionsPage}
						pageSize={SUBMISSION_PAGE_SIZE}
						total={submissionsTotal}
						onPageChange={setSubmissionsPage}
					/>
				</div>
			</Dialog>

			<Dialog
				open={deleteTarget !== null}
				onOpenChange={open => {
					if (!open && !deleteLoading) setDeleteTarget(null);
				}}
				title="删除问卷"
				description={
					deleteTarget
						? `确定要删除「${deleteTarget.title}」吗？删除后填写链接立即失效。`
						: undefined
				}
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setDeleteTarget(null)}
							isDisabled={deleteLoading}
						>
							取消
						</Button>
						<Button
							variant="danger"
							onPress={() => void handleDelete()}
							isPending={deleteLoading}
						>
							删除
						</Button>
					</>
				}
			>
				<p className="text-sm text-muted">
					删除为软删除：问卷不再可见，但已提交的答案仍保留在数据库中，便于后续追溯。
				</p>
			</Dialog>
		</>
	);
}
