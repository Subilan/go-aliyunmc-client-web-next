import { useCallback, useEffect, useRef, useState } from 'react';
import {
	Button,
	Label,
	ListBox,
	Popover,
	SearchField,
	Select,
	Spinner,
	Table
} from '@heroui/react';
import { Link } from 'react-router';
import { toast } from '~/utils/toast';
import {
	CheckIcon,
	ClipboardListIcon,
	PlusIcon,
	RefreshCwIcon,
	XIcon
} from 'lucide-react';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';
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
	listSurveys,
	surveyPublicUrl,
	surveySkinText,
	updateSurvey,
	visibilityText,
	type SurveyDetail,
	type SurveyListed,
	type SurveyUpdateInput
} from '~/utils/requests/survey';
import { Times } from '~/utils/times';

const PAGE_SIZE = 10;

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
		regex?: string;
		min_length?: number;
		max_length?: number;
		multiline?: boolean;
		options?: Array<{ label: string; other?: boolean; exclusive?: boolean }>;
	}>
) {
	return JSON.stringify(
		questions.map(question => [
			question.type,
			question.title.trim(),
			!!question.required,
			...(question.type === 'text'
				? [
						question.regex?.trim() ?? '',
						question.min_length ?? 0,
						question.max_length ?? 999,
						question.multiline ?? true
					]
				: []),
			(question.options ?? []).map(option => [
				option.label.trim(),
				!!option.other,
				!!option.exclusive
			])
		])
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
	const [copyMenuRowId, setCopyMenuRowId] = useState<number | null>(null);
	const togglingIdRef = useRef<number | null>(null);

	const [editorOpen, setEditorOpen] = useState(false);
	const [editorMode, setEditorMode] = useState<EditorMode>('create');
	const [editorLoading, setEditorLoading] = useState(false);
	const [original, setOriginal] = useState<SurveyDetail | null>(null);
	const [draft, setDraft] = useState<SurveyDraft>(createEmptyDraft);
	const [saving, setSaving] = useState(false);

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

	function openCreate() {
		setEditorMode('create');
		setOriginal(null);
		setDraft(createEmptyDraft());
		setEditorOpen(true);
	}

	async function openEdit(row: SurveyListed) {
		setEditorMode('edit');
		setOriginal(null);
		setDraft(createEmptyDraft());
		setEditorOpen(true);
		setEditorLoading(true);

		const result = await getSurvey(row.id);
		setEditorLoading(false);
		if (result.data) {
			setOriginal(result.data);
			setDraft(draftFromDetail(result.data));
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
			const slug = draft.slug.trim();
			const result = await createSurvey({
				title: draft.title.trim(),
				description: draft.description.trim(),
				visibility: draft.visibility,
				skin: draft.skin,
				slug: slug || undefined,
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
		const slug = draft.slug.trim();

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
		if (slug !== (original.slug ?? '')) input.slug = slug || null;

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

	async function handleToggleEnabled(row: SurveyListed) {
		if (togglingIdRef.current !== null) return;
		togglingIdRef.current = row.id;
		const result = await updateSurvey(row.id, { enabled: !row.enabled });
		togglingIdRef.current = null;
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success(row.enabled ? '问卷已停用' : '问卷已启用');
		void fetchList(true);
	}

	async function copyLink(identifier: string) {
		try {
			await navigator.clipboard.writeText(surveyPublicUrl(identifier));
			toast.success('已复制访问链接');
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
							token 不可猜测；也可以设置便于记忆的 slug 别名，两者都能打开问卷。
							站内问卷还要求先登录。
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
						<LoadingButton
							variant="secondary"
							onPress={async () => {
								setRefreshing(true);
								await fetchList(true);
								setRefreshing(false);
							}}
							isDisabled={refreshing}
							isPending={refreshing}
							leadingIcon={<RefreshCwIcon className="size-4" />}
						>
							刷新
						</LoadingButton>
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
								<ListBox.Item id="true" textValue="启用">
									启用
									<ListBox.ItemIndicator />
								</ListBox.Item>
								<ListBox.Item id="false" textValue="停用">
									停用
									<ListBox.ItemIndicator />
								</ListBox.Item>
							</ListBox>
						</Select.Popover>
					</Select>
				</div>

				<Table>
					<Table.ScrollContainer>
						<Table.Content aria-label="问卷列表" className="min-w-[1180px]">
							<Table.Header>
								<Table.Column isRowHeader id="title">
									问卷标题
								</Table.Column>
								<Table.Column id="slug">访问别名</Table.Column>
								<Table.Column id="visibility">可见范围</Table.Column>
								<Table.Column id="skin">皮肤</Table.Column>
								<Table.Column id="status">是否启用</Table.Column>
								<Table.Column id="submissions">提交份数</Table.Column>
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
									<TableSkeletonRows columns={9} />
								) : (
									rows.map(row => (
										<Table.Row key={row.id} id={row.id}>
											<Table.Cell>
												<span className="text-sm">{row.title}</span>
											</Table.Cell>
											<Table.Cell>
												{row.slug ? (
													<code
														title="可通过该别名访问问卷"
														className="rounded bg-surface-secondary px-1.5 py-0.5 text-xs text-muted"
													>
														/{row.slug}
													</code>
												) : (
													<span className="text-sm text-muted">未设置</span>
												)}
											</Table.Cell>
											<Table.Cell>
												<span className="text-sm">
													{visibilityText(row.visibility)}
												</span>
											</Table.Cell>
											<Table.Cell>
												<span className="text-sm">
													{surveySkinText(row.skin)}
												</span>
											</Table.Cell>
											<Table.Cell>
												{row.enabled ? (
													<CheckIcon
														className="size-4 text-success"
														aria-label="启用"
													/>
												) : (
													<XIcon
														className="size-4 text-danger"
														aria-label="停用"
													/>
												)}
											</Table.Cell>
											<Table.Cell>
												<span className="text-sm">{row.submission_count} 份</span>
											</Table.Cell>
											<Table.Cell>
												<span
													title={`Unix 毫秒时间戳：${row.version}`}
													className="whitespace-nowrap text-sm"
												>
													{Times.formatDate(row.version)}
												</span>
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
														href={surveyPublicUrl(row.slug ?? row.public_token)}
														target="_blank"
														rel="noreferrer"
														aria-label="查看问卷"
														className={ACTION_LINK}
													>
														查看
													</a>
													<Link
														to={`/admin/surveys/${row.id}/submissions`}
														className={ACTION_LINK}
													>
														提交记录
													</Link>
													<button
														type="button"
														onClick={() => void openEdit(row)}
														className={ACTION_LINK}
													>
														编辑
													</button>
													{row.slug ? (
														<Popover
															isOpen={copyMenuRowId === row.id}
															onOpenChange={open =>
																setCopyMenuRowId(open ? row.id : null)
															}
														>
															<Popover.Trigger
																aria-label="选择要复制的访问链接"
																className={ACTION_LINK}
															>
																复制链接
															</Popover.Trigger>
															<Popover.Content
																placement="bottom"
																offset={8}
																className="w-48"
															>
																<Popover.Dialog className="flex flex-col gap-1 p-2">
																	<Popover.Heading className="px-2 py-1 text-xs font-medium text-muted">
																		选择访问链接
																	</Popover.Heading>
																	<Button
																		size="sm"
																		variant="ghost"
																		className="justify-start"
																		onPress={() => {
																			setCopyMenuRowId(null);
																			void copyLink(row.public_token);
																		}}
																	>
																		Token 链接
																	</Button>
																	<Button
																		size="sm"
																		variant="ghost"
																		className="justify-start"
																		onPress={() => {
																			setCopyMenuRowId(null);
																			void copyLink(row.slug!);
																		}}
																	>
																		别名链接
																	</Button>
																</Popover.Dialog>
															</Popover.Content>
														</Popover>
													) : (
														<button
															type="button"
															onClick={() => void copyLink(row.public_token)}
															className={ACTION_LINK}
														>
															复制链接
														</button>
													)}
													<button
														type="button"
														onClick={() => void handleToggleEnabled(row)}
														className={ACTION_LINK}
													>
														{row.enabled ? '停用' : '启用'}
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
				description="创建后把填写链接发给填写者即可收集回答。"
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
						<LoadingButton
							onPress={() => void handleSave()}
							isPending={saving}
							isDisabled={editorLoading}
						>
							{editorMode === 'create' ? '创建问卷' : '保存修改'}
						</LoadingButton>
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
						<LoadingButton
							variant="danger"
							onPress={() => void handleDelete()}
							isPending={deleteLoading}
						>
							删除
						</LoadingButton>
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
