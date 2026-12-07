import { useCallback, useContext, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Chip, Label, ListBox, SearchField, Select, Table } from '@heroui/react';
import { toast } from '~/utils/toast';
import { BanIcon, FingerprintIcon, PlusIcon, PowerIcon, RefreshCwIcon } from 'lucide-react';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import { PaginationBar, TableSkeletonRows } from '~/components/admin/admin-ui';
import { Form } from '~/components/form/Form';
import { PermissionsContext } from '~/contexts/permissions';
import type { WhitelistEntry } from '~/types/WhitelistEntry';
import {
	addWhitelist,
	deactivateWhitelist,
	listWhitelist
} from '~/utils/requests/whitelist';
import { Times } from '~/utils/times';

const PAGE_SIZE = 10;

type ActiveFilter = 'all' | 'true' | 'false';

interface AddPayload {
	name: string;
	uuid?: string;
}

/** 与后端一致：32 位裸 UUID 或小写虚线格式都由服务端规范化。 */
const UUID_PATTERN =
	/^([0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;

export default function AdminWhitelistPage() {
	const permissions = useContext(PermissionsContext);
	const canManage = permissions?.can_manage_whitelist ?? true;

	const [rows, setRows] = useState<WhitelistEntry[]>([]);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(0);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');
	const [keywordSearch, setKeywordSearch] = useState('');
	const [keyword, setKeyword] = useState('');

	const [addOpen, setAddOpen] = useState(false);
	const [addLoading, setAddLoading] = useState(false);
	const addForm = useForm<AddPayload>();

	const [target, setTarget] = useState<WhitelistEntry | null>(null);
	const [deactivateLoading, setDeactivateLoading] = useState(false);
	const [enablingId, setEnablingId] = useState<number | null>(null);

	const fetchList = useCallback(
		async (silent = false) => {
			if (!silent) setLoading(true);
			const result = await listWhitelist({
				keyword: keyword || undefined,
				active: activeFilter === 'all' ? undefined : activeFilter,
				limit: PAGE_SIZE,
				offset: page * PAGE_SIZE
			});
			if (result.error === null) {
				setRows(result.data.items ?? []);
				setTotal(result.data.total);
			} else {
				toast.danger(result.error);
			}
			setLoading(false);
		},
		[page, activeFilter, keyword]
	);

	useEffect(() => {
		fetchList();
	}, [fetchList]);

	// 关键词输入做 300ms 防抖，避免每输入一个字符都查询一次。
	useEffect(() => {
		const timeout = window.setTimeout(() => {
			setKeyword(keywordSearch.trim());
			setPage(0);
		}, 300);
		return () => window.clearTimeout(timeout);
	}, [keywordSearch]);

	function openAddDialog() {
		addForm.reset({ name: '', uuid: '' });
		setAddOpen(true);
	}

	async function handleAdd(data: AddPayload) {
		const name = data.name.trim();
		const uuid = data.uuid?.trim() ?? '';
		setAddLoading(true);
		const result = await addWhitelist(uuid ? { name, uuid } : { name });
		setAddLoading(false);
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success(`已添加「${result.data.name}」`);
		setAddOpen(false);
		addForm.reset({ name: '', uuid: '' });
		// 列表按名称升序，新条目不一定落在当前页，回到第一页查看。
		if (page === 0) fetchList(true);
		else setPage(0);
	}

	async function handleDeactivate() {
		if (!target) return;
		setDeactivateLoading(true);
		const result = await deactivateWhitelist(target.uuid);
		setDeactivateLoading(false);
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success(`已停用「${target.name}」`);
		setTarget(null);
		fetchList(true);
	}

	async function handleEnable(entry: WhitelistEntry) {
		setEnablingId(entry.id);
		// 后端按 UUID 识别条目，重新添加即把 active 置回 true。
		const result = await addWhitelist({ name: entry.name, uuid: entry.uuid });
		setEnablingId(null);
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success(`已启用「${result.data.name}」`);
		fetchList(true);
	}

	return (
		<>
			<PageHeader
				icon={<FingerprintIcon />}
				title="白名单"
				info={
					<>
						<p>
							白名单保存在服务端数据库，游戏服务器插件直连该表只读查询，
							后端不再生成或同步 whitelist.json 文件。
						</p>
						<p>
							「停用」不会删除记录：该条目立即对游戏失效，并解除当前用户的绑定；
							历史排行榜仍会用这条记录解析玩家名称。即使把名单清空，原版服务器的 op
							仍可进入并执行 /whitelist 命令。
						</p>
						<p>
							添加时只需填写游戏名；留空 UUID 时由服务端向 Mojang 查询。Mojang
							不可达或改名后查询不到时，可手动填入 32 位或虚线格式 UUID。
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
						{canManage && (
							<Button onPress={openAddDialog}>
								<PlusIcon className="size-4" />
								添加白名单
							</Button>
						)}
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
						<Label>搜索游戏名或 UUID</Label>
						<SearchField.Group>
							<SearchField.SearchIcon />
							<SearchField.Input placeholder="输入游戏名或完整 UUID…" />
							<SearchField.ClearButton />
						</SearchField.Group>
					</SearchField>
					<Select
						className="w-36"
						value={activeFilter}
						onChange={value => {
							setActiveFilter(String(value) as ActiveFilter);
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
						<Table.Content aria-label="白名单列表" className="min-w-[860px]">
							<Table.Header>
								<Table.Column isRowHeader id="name">
									游戏名
								</Table.Column>
								<Table.Column id="uuid">UUID</Table.Column>
								<Table.Column id="active">状态</Table.Column>
								<Table.Column id="bound_username">绑定账号</Table.Column>
								<Table.Column id="created_at">添加时间</Table.Column>
								<Table.Column id="actions">操作</Table.Column>
							</Table.Header>
							<Table.Body
								renderEmptyState={() => (
									<EmptyState
										title="白名单为空"
										description={
											keyword || activeFilter !== 'all'
												? '尝试调整搜索关键词或状态筛选。'
												: '添加第一位玩家后，插件即可从数据库读取名单。'
										}
										className="border-0 bg-transparent py-8"
									/>
								)}
							>
								{loading ? (
									<TableSkeletonRows columns={6} />
								) : (
									rows.map(entry => (
										<Table.Row key={entry.id} id={entry.id}>
											<Table.Cell>
												<span className="text-sm font-medium">{entry.name}</span>
											</Table.Cell>
											<Table.Cell>
												<span
													className="font-mono text-xs text-muted"
													title={entry.uuid}
												>
													{entry.uuid}
												</span>
											</Table.Cell>
											<Table.Cell>
												<Chip
													size="sm"
													variant="soft"
													color={entry.active ? 'success' : 'default'}
												>
													{entry.active ? '启用中' : '已停用'}
												</Chip>
											</Table.Cell>
											<Table.Cell>
												{entry.bound_username ? (
													<span className="text-sm">
														{entry.bound_username}
													</span>
												) : (
													<span className="text-xs text-muted">未绑定</span>
												)}
											</Table.Cell>
											<Table.Cell>
												<span
													title={Times.formatDate(entry.created_at)}
													className="text-sm"
												>
													{Times.formatDate(entry.created_at, 'YYYY-MM-DD')}
												</span>
											</Table.Cell>
											<Table.Cell>
												{entry.active ? (
													canManage ? (
														<Button
															size="sm"
															variant="danger-soft"
															onPress={() => setTarget(entry)}
														>
															<BanIcon className="size-3.5" />
															停用
														</Button>
													) : (
														<span className="text-xs text-muted">
															权限不足
														</span>
													)
												) : canManage ? (
													<Button
														size="sm"
														variant="secondary"
														onPress={() => handleEnable(entry)}
														isPending={enablingId === entry.id}
														isDisabled={
															enablingId !== null &&
															enablingId !== entry.id
														}
													>
														<PowerIcon className="size-3.5" />
														启用
													</Button>
												) : (
													<span className="text-xs text-muted">
														权限不足
													</span>
												)}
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
				open={addOpen}
				onOpenChange={open => {
					if (!open && !addLoading) setAddOpen(false);
				}}
				title="添加白名单"
				description="填写游戏名即可；留空 UUID 会由服务端向 Mojang 查询当前 UUID。"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setAddOpen(false)}
							isDisabled={addLoading}
						>
							取消
						</Button>
						<Button
							type="submit"
							form="admin-add-whitelist-form"
							isPending={addLoading}
						>
							添加
						</Button>
					</>
				}
			>
				<form
					id="admin-add-whitelist-form"
					className="flex flex-col gap-3"
					onSubmit={addForm.handleSubmit(handleAdd)}
				>
					<Form.StringInput
						name="name"
						label="游戏名"
						required
						maxlength={16}
						placeholder="Minecraft 游戏名"
						control={addForm.control}
						rules={{
							pattern: {
								value: /^[A-Za-z0-9_]{1,16}$/,
								message: '只能包含英文字母、数字和下划线，最长 16 位'
							}
						}}
					/>
					<Form.StringInput
						name="uuid"
						label="UUID（可选）"
						placeholder="留空自动向 Mojang 查询"
						control={addForm.control}
						rules={{
							pattern: {
								value: UUID_PATTERN,
								message: '请填写 32 位或虚线格式的 UUID'
							}
						}}
					/>
					<p className="-mt-1 text-xs text-muted">
						同名的其他账号已在白名单中时会拒绝添加；该 UUID 已停用时会被重新启用。
					</p>
				</form>
			</Dialog>

			<Dialog
				open={target !== null}
				onOpenChange={open => {
					if (!open && !deactivateLoading) setTarget(null);
				}}
				title="停用白名单"
				description={
					target
						? `确定要停用「${target.name}」吗？停用后该玩家无法进入服务器，当前绑定会被解除。`
						: undefined
				}
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setTarget(null)}
							isDisabled={deactivateLoading}
						>
							取消
						</Button>
						<Button
							variant="danger"
							onPress={handleDeactivate}
							isPending={deactivateLoading}
						>
							停用
						</Button>
					</>
				}
			>
				<p className="text-sm text-muted">
					条目不会被删除，历史排行榜仍能显示该玩家的名称；需要恢复时在列表中点击「启用」即可。
				</p>
			</Dialog>
		</>
	);
}
