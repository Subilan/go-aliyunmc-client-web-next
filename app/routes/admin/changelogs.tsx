import { useCallback, useEffect, useState } from 'react';
import {
	Button,
	Chip,
	Input,
	Label,
	ListBox,
	Select,
	Spinner,
	TextArea,
	TextField
} from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	HeartIcon,
	MegaphoneIcon,
	PencilIcon,
	PlusIcon,
	RefreshCwIcon,
	Trash2Icon
} from 'lucide-react';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';
import { PaginationBar, SectionCard } from '~/components/admin/admin-ui';
import {
	categoryText,
	createChangelog,
	deleteChangelog,
	getChangelogs,
	updateChangelog,
	type ChangelogItem
} from '~/utils/requests/changelog';
import { Times } from '~/utils/times';

const PAGE_SIZE = 10;
type Category = ChangelogItem['category'];

function CategoryChip(props: { category: Category }) {
	return (
		<Chip
			size="sm"
			variant="soft"
			color={props.category === 'platform' ? 'accent' : 'default'}
		>
			{categoryText(props.category)}
		</Chip>
	);
}

interface EditorState {
	mode: 'create' | 'edit';
	id: number | null;
	title: string;
	body: string;
	category: Category;
}

const EMPTY_EDITOR: EditorState = {
	mode: 'create',
	id: null,
	title: '',
	body: '',
	category: 'platform'
};

export default function AdminChangelogsPage() {
	const [items, setItems] = useState<ChangelogItem[]>([]);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(1);
	const [categoryFilter, setCategoryFilter] = useState<'all' | Category>('all');
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);

	const [editorOpen, setEditorOpen] = useState(false);
	const [editor, setEditor] = useState<EditorState>(EMPTY_EDITOR);
	const [saving, setSaving] = useState(false);

	const [deleteTarget, setDeleteTarget] = useState<ChangelogItem | null>(null);
	const [deleteLoading, setDeleteLoading] = useState(false);

	const [viewing, setViewing] = useState<ChangelogItem | null>(null);

	const fetchChangelogs = useCallback(
		async (silent = false) => {
			if (!silent) setLoading(true);
			const result = await getChangelogs({
				page,
				pageSize: PAGE_SIZE,
				sortBy: 'desc',
				category: categoryFilter === 'all' ? undefined : categoryFilter
			});
			if (result.error === null) {
				// 后端在没有任何数据时会把 items 序列化为 null。
				setItems(result.data.items ?? []);
				setTotal(result.data.total);
			} else {
				toast.danger(result.error);
			}
			setLoading(false);
		},
		[page, categoryFilter]
	);

	useEffect(() => {
		fetchChangelogs();
	}, [fetchChangelogs]);

	function openCreate() {
		setEditor({ ...EMPTY_EDITOR, category: categoryFilter === 'all' ? 'platform' : categoryFilter });
		setEditorOpen(true);
	}

	function openEdit(item: ChangelogItem) {
		setEditor({
			mode: 'edit',
			id: item.id,
			title: item.title,
			body: item.body,
			category: item.category
		});
		setEditorOpen(true);
	}

	async function handleSave() {
		const title = editor.title.trim();
		const body = editor.body.trim();
		if (!title || !body) {
			toast.danger('标题和正文都不能为空');
			return;
		}

		setSaving(true);
		const payload = { title, body, category: editor.category };
		const result =
			editor.mode === 'create'
				? await createChangelog(payload)
				: await updateChangelog(editor.id!, payload);
		setSaving(false);

		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success(editor.mode === 'create' ? '更新日志已发布' : '更新日志已修改');
		setEditorOpen(false);
		if (editor.mode === 'create') {
			setPage(1);
			fetchChangelogs(true);
		} else {
			fetchChangelogs(true);
		}
	}

	async function handleDelete() {
		if (!deleteTarget) return;
		setDeleteLoading(true);
		const result = await deleteChangelog(deleteTarget.id);
		setDeleteLoading(false);
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success('更新日志已删除');
		setDeleteTarget(null);
		if (items.length === 1 && page > 1) setPage(page - 1);
		else fetchChangelogs(true);
	}

	return (
		<>
			<PageHeader
				icon={<MegaphoneIcon />}
				title="更新日志"
				info={
					<>
						<p>
							发布玩家中心与服务器的更新公告。发布后会立即出现在玩家端的「更新日志」页面，
							玩家可以查看并点赞。
						</p>
						<p>正文支持简单的标题（#）、列表（-）与段落写法，空行分隔段落。</p>
					</>
				}
				actions={
					<>
						<LoadingButton
							variant="secondary"
							onPress={async () => {
								setRefreshing(true);
								await fetchChangelogs(true);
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
							新建更新日志
						</Button>
					</>
				}
			/>

			<div className="space-y-4">
				<div className="flex flex-wrap items-center gap-3">
					<Select
						className="w-36"
						value={categoryFilter}
						onChange={value => {
							setCategoryFilter(String(value) as 'all' | Category);
							setPage(1);
						}}
					>
						<Label>分类</Label>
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
								<ListBox.Item id="platform" textValue="玩家中心">
									玩家中心
									<ListBox.ItemIndicator />
								</ListBox.Item>
								<ListBox.Item id="server" textValue="服务器">
									服务器
									<ListBox.ItemIndicator />
								</ListBox.Item>
							</ListBox>
						</Select.Popover>
					</Select>
					<span className="text-sm text-muted">共 {total} 条</span>
				</div>

				{loading ? (
					<SectionCard title="加载中">
						<div className="flex min-h-32 items-center justify-center">
							<Spinner size="md" color="current" className="text-muted" aria-label="加载中" />
						</div>
					</SectionCard>
				) : items.length === 0 ? (
					<EmptyState
						title="还没有更新日志"
						description="点击右上角的「新建更新日志」发布第一条公告。"
						action={
							<Button onPress={openCreate}>
								<PlusIcon className="size-4" />
								新建更新日志
							</Button>
						}
					/>
				) : (
					<div className="space-y-3">
						{items.map(item => (
							<SectionCard
								key={item.id}
								title={
									<div className="flex flex-wrap items-center gap-2">
										<CategoryChip category={item.category} />
										<span className="text-base font-semibold">{item.title}</span>
									</div>
								}
								description={
									<span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
										<span>发布于 {Times.formatDate(item.created_at)}</span>
										{Times.formatDate(item.updated_at) !==
											Times.formatDate(item.created_at) && (
											<span>修改于 {Times.formatDate(item.updated_at)}</span>
										)}
										<span className="inline-flex items-center gap-1">
											<HeartIcon className="size-3.5" />
											{item.like_count}
										</span>
									</span>
								}
								actions={
									<>
										<Button
											size="sm"
											variant="ghost"
											onPress={() => setViewing(item)}
										>
											查看
										</Button>
										<Button
											size="sm"
											variant="tertiary"
											onPress={() => openEdit(item)}
										>
											<PencilIcon className="size-3.5" />
											编辑
										</Button>
										<Button
											size="sm"
											variant="danger-soft"
											onPress={() => setDeleteTarget(item)}
										>
											<Trash2Icon className="size-3.5" />
											删除
										</Button>
									</>
								}
							>
								<p className="line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-muted">
									{item.body}
								</p>
							</SectionCard>
						))}
					</div>
				)}

				<PaginationBar
					page={page - 1}
					pageSize={PAGE_SIZE}
					total={total}
					onPageChange={next => setPage(next + 1)}
				/>
			</div>

			<Dialog
				open={editorOpen}
				onOpenChange={open => {
					if (!open && !saving) setEditorOpen(false);
				}}
				title={editor.mode === 'create' ? '新建更新日志' : '编辑更新日志'}
				description="发布后玩家可立即在更新日志页面看到。"
				size="lg"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setEditorOpen(false)}
							isDisabled={saving}
						>
							取消
						</Button>
						<LoadingButton onPress={handleSave} isPending={saving}>
							{editor.mode === 'create' ? '发布' : '保存'}
						</LoadingButton>
					</>
				}
			>
				<div className="flex flex-col gap-3">
					<TextField fullWidth>
						<Label>标题</Label>
						<Input
							value={editor.title}
							onChange={event =>
								setEditor(current => ({ ...current, title: event.target.value }))
							}
							placeholder="例如：2026 年 12 月更新"
						/>
					</TextField>

					<Select
						value={editor.category}
						onChange={value =>
							setEditor(current => ({
								...current,
								category: String(value) as Category
							}))
						}
					>
						<Label>分类</Label>
						<Select.Trigger>
							<Select.Value />
							<Select.Indicator />
						</Select.Trigger>
						<Select.Popover>
							<ListBox>
								<ListBox.Item id="platform" textValue="玩家中心">
									玩家中心
									<ListBox.ItemIndicator />
								</ListBox.Item>
								<ListBox.Item id="server" textValue="服务器">
									服务器
									<ListBox.ItemIndicator />
								</ListBox.Item>
							</ListBox>
						</Select.Popover>
					</Select>

					<TextField fullWidth>
						<Label>正文</Label>
						<TextArea
							className="min-h-52 w-full"
							value={editor.body}
							onChange={event =>
								setEditor(current => ({ ...current, body: event.target.value }))
							}
							placeholder={'## 新增\n- 新的功能\n\n## 修复\n- 修复了某个问题'}
						/>
					</TextField>
					<p className="text-xs text-muted">
						正文支持以 # 开头的标题和以 - 开头的列表项，空行分隔段落。
					</p>
				</div>
			</Dialog>

			<Dialog
				open={viewing !== null}
				onOpenChange={open => {
					if (!open) setViewing(null);
				}}
				title={viewing?.title}
				description={
					viewing ? `${categoryText(viewing.category)} · ${Times.formatDate(viewing.created_at)}` : undefined
				}
				size="lg"
				footer={
					<Button variant="secondary" onPress={() => setViewing(null)}>
						关闭
					</Button>
				}
			>
				<div className="whitespace-pre-wrap text-sm leading-relaxed text-muted">
					{viewing?.body}
				</div>
			</Dialog>

			<Dialog
				open={deleteTarget !== null}
				onOpenChange={open => {
					if (!open && !deleteLoading) setDeleteTarget(null);
				}}
				title="删除更新日志"
				description={
					deleteTarget
						? `确定要删除「${deleteTarget.title}」吗？此操作不可撤销。`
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
						<LoadingButton variant="danger" onPress={handleDelete} isPending={deleteLoading}>
							删除
						</LoadingButton>
					</>
				}
			/>
		</>
	);
}
