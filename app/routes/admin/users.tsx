import { useCallback, useContext, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
	Button,
	Chip,
	Label,
	ListBox,
	SearchField,
	Select,
	Table,
	type SortDescriptor
} from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	BanIcon,
	Loader2Icon,
	PlusIcon,
	RefreshCwIcon,
	ShieldCheckIcon,
	UndoIcon
} from 'lucide-react';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';
import { PaginationBar, TableSkeletonRows } from '~/components/admin/admin-ui';
import { Form } from '~/components/form/Form';
import { UserContext } from '~/contexts/user';
import { PermissionsContext } from '~/contexts/permissions';
import type { User } from '~/types/User';
import {
	banUser,
	changeUserRole,
	createUser,
	listUsers,
	unbanUser,
	type BanResponse
} from '~/utils/requests/ban';
import { Times } from '~/utils/times';

const PAGE_SIZE = 10;

type Role = User['role'];
type RoleId = 'basic' | 'operator' | 'superuser';

const ROLE_LABELS: Record<Role, string> = {
	'': '普通用户',
	operator: '操作员',
	superuser: '超级用户'
};

const ROLE_LEVEL: Record<Role, number> = {
	'': 1,
	operator: 2,
	superuser: 3
};

const ROLE_OPTIONS: Array<{ id: RoleId; role: Role; label: string }> = [
	{ id: 'basic', role: '', label: '普通用户' },
	{ id: 'operator', role: 'operator', label: '操作员' },
	{ id: 'superuser', role: 'superuser', label: '超级用户' }
];

function roleToId(role: Role): RoleId {
	return ROLE_OPTIONS.find(option => option.role === role)?.id ?? 'basic';
}

function RoleChip(props: { role: Role }) {
	const color =
		props.role === 'superuser' ? 'warning' : props.role === 'operator' ? 'accent' : 'default';
	return (
		<Chip size="sm" variant="soft" color={color}>
			{ROLE_LABELS[props.role]}
		</Chip>
	);
}

interface CreateUserPayload {
	username: string;
	password: string;
}

interface ConfirmState {
	title: string;
	description: string;
	confirmText: string;
	danger?: boolean;
	run: () => Promise<void>;
}

export default function AdminUsersPage() {
	const currentUser = useContext(UserContext);
	const permissions = useContext(PermissionsContext);

	const [rows, setRows] = useState<User[]>([]);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(0);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [bannedFilter, setBannedFilter] = useState<'all' | 'true' | 'false'>('all');
	const [usernameSearch, setUsernameSearch] = useState('');
	const [usernameFilter, setUsernameFilter] = useState('');
	const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
		column: 'id',
		direction: 'descending'
	});

	const [confirm, setConfirm] = useState<ConfirmState | null>(null);
	const [confirmLoading, setConfirmLoading] = useState(false);

	const [roleTarget, setRoleTarget] = useState<User | null>(null);
	const [selectedRoleId, setSelectedRoleId] = useState<RoleId>('basic');
	const [roleLoading, setRoleLoading] = useState(false);

	const [createOpen, setCreateOpen] = useState(false);
	const [createRoleId, setCreateRoleId] = useState<RoleId>('basic');
	const [createLoading, setCreateLoading] = useState(false);
	const createForm = useForm<CreateUserPayload>();

	const canCreateUser = permissions?.can_create_user ?? true;
	const canChangeRole =
		permissions?.can_change_user_role ?? currentUser?.role === 'superuser';

	const fetchUsers = useCallback(
		async (silent = false) => {
			if (!silent) setLoading(true);
			const sort = String(sortDescriptor.column);
			const result = await listUsers({
				banned: bannedFilter === 'all' ? undefined : bannedFilter,
				username: usernameFilter || undefined,
				limit: PAGE_SIZE,
				offset: page * PAGE_SIZE,
				sort: ['id', 'username', 'created_at', 'last_login_at'].includes(sort)
					? sort
					: 'id',
				order: sortDescriptor.direction === 'ascending' ? 'asc' : 'desc'
			});
			if (result.error === null) {
				setRows(result.data.users ?? []);
				setTotal(result.data.total);
			} else {
				toast.danger(result.error);
			}
			setLoading(false);
		},
		[page, bannedFilter, usernameFilter, sortDescriptor]
	);

	useEffect(() => {
		fetchUsers();
	}, [fetchUsers]);

	// 用户名输入做 300ms 防抖，避免每输入一个字符都查询一次。
	useEffect(() => {
		const timeout = window.setTimeout(() => {
			setUsernameFilter(usernameSearch);
			setPage(0);
		}, 300);
		return () => window.clearTimeout(timeout);
	}, [usernameSearch]);

	function handleSortChange(descriptor: SortDescriptor) {
		setSortDescriptor(descriptor);
		setPage(0);
	}

	function canManageUser(target: User) {
		if (!currentUser || target.ID === currentUser.ID) return false;
		return (ROLE_LEVEL[currentUser.role] ?? 0) > (ROLE_LEVEL[target.role] ?? 0);
	}

	function openBanConfirm(target: User, type: 'ban' | 'unban') {
		setConfirm({
			title: type === 'ban' ? '封禁用户' : '取消封禁',
			description:
				type === 'ban'
					? `确定要封禁用户「${target.username}」吗？封禁后该用户将无法登录和使用任何功能。`
					: `确定要取消对用户「${target.username}」的封禁吗？`,
			confirmText: type === 'ban' ? '封禁' : '取消封禁',
			danger: type === 'ban',
			run: async () => {
				const request = type === 'ban' ? banUser : unbanUser;
				const result = await request({ user_ids: [target.ID] });
				if (result.error !== null) {
					toast.danger(result.error);
					return;
				}
				const data = result.data as BanResponse;
				if (data.affected_count > 0) {
					toast.success(type === 'ban' ? '已封禁用户' : '已取消封禁');
				} else if (data.skipped_self) {
					toast.info('不能操作自己');
				} else {
					toast.info('没有可操作的用户');
				}
				fetchUsers(true);
			}
		});
	}

	function openRoleDialog(target: User) {
		if (target.ID === currentUser?.ID) return;
		setRoleTarget(target);
		setSelectedRoleId(roleToId(target.role));
	}

	async function handleRoleChange() {
		if (!roleTarget) return;
		const nextRole = ROLE_OPTIONS.find(option => option.id === selectedRoleId)?.role ?? '';
		if (nextRole === roleTarget.role) {
			setRoleTarget(null);
			return;
		}
		setRoleLoading(true);
		const result = await changeUserRole({ user_id: roleTarget.ID, role: nextRole });
		setRoleLoading(false);
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success(`已将「${roleTarget.username}」变更为${ROLE_LABELS[nextRole]}`);
		setRoleTarget(null);
		fetchUsers(true);
	}

	function openCreateDialog() {
		createForm.reset({ username: '', password: '' });
		setCreateRoleId('basic');
		setCreateOpen(true);
	}

	async function handleCreateUser(data: CreateUserPayload) {
		const role = ROLE_OPTIONS.find(option => option.id === createRoleId)?.role ?? '';
		setCreateLoading(true);
		const result = await createUser({
			username: data.username,
			password: data.password,
			role
		});
		setCreateLoading(false);
		if (result.error !== null) {
			toast.danger(result.error);
			return;
		}
		toast.success(`已创建${ROLE_LABELS[result.data.role]}「${result.data.username}」`);
		setCreateOpen(false);
		createForm.reset({ username: '', password: '' });
		// 列表默认按 ID 倒序，新建用户会落在第一页。
		if (page === 0) fetchUsers(true);
		else setPage(0);
	}

	async function handleConfirm() {
		if (!confirm) return;
		setConfirmLoading(true);
		try {
			await confirm.run();
			setConfirm(null);
		} finally {
			setConfirmLoading(false);
		}
	}

	const createRoleOptions = ROLE_OPTIONS.filter(option => {
		if (currentUser?.role === 'superuser') return true;
		if (currentUser?.role === 'operator') return option.role !== 'superuser';
		return false;
	});

	return (
		<>
			<PageHeader
				icon={<ShieldCheckIcon />}
				title="用户管理"
				info={
					<>
						<p>
							查看用户列表、创建账号、封禁或解封用户，并调整角色权限。
							操作员只能管理权限低于自己的用户，只有超级用户可以变更角色。
						</p>
					</>
				}
				actions={
					<>
						<LoadingButton
							variant="secondary"
							onPress={async () => {
								setRefreshing(true);
								await fetchUsers(true);
								setRefreshing(false);
							}}
							isDisabled={refreshing}
							isPending={refreshing}
							leadingIcon={<RefreshCwIcon className="size-4" />}
						>
							刷新
						</LoadingButton>
						{canCreateUser && (
							<Button onPress={openCreateDialog}>
								<PlusIcon className="size-4" />
								创建用户
							</Button>
						)}
					</>
				}
			/>

			<div className="space-y-4">
				<div className="flex flex-wrap items-center gap-3">
					<SearchField
						value={usernameSearch}
						onChange={setUsernameSearch}
						className="w-full sm:w-64"
					>
						<Label>搜索用户名</Label>
						<SearchField.Group>
							<SearchField.SearchIcon />
							<SearchField.Input placeholder="输入用户名…" />
							<SearchField.ClearButton />
						</SearchField.Group>
					</SearchField>
					<Select
						className="w-36"
						value={bannedFilter}
						onChange={value => {
							setBannedFilter(String(value) as 'all' | 'true' | 'false');
							setPage(0);
						}}
					>
						<Label>封禁状态</Label>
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
								<ListBox.Item id="false" textValue="未封禁">
									未封禁
									<ListBox.ItemIndicator />
								</ListBox.Item>
								<ListBox.Item id="true" textValue="已封禁">
									已封禁
									<ListBox.ItemIndicator />
								</ListBox.Item>
							</ListBox>
						</Select.Popover>
					</Select>
				</div>

				<Table>
					<Table.ScrollContainer>
						<Table.Content
							aria-label="用户列表"
							className="min-w-[900px]"
							sortDescriptor={sortDescriptor}
							onSortChange={handleSortChange}
						>
							<Table.Header>
								<Table.Column allowsSorting isRowHeader id="id">
									{({ sortDirection }) => (
										<Table.SortableColumnHeader sortDirection={sortDirection}>
											ID
										</Table.SortableColumnHeader>
									)}
								</Table.Column>
								<Table.Column allowsSorting id="username">
									{({ sortDirection }) => (
										<Table.SortableColumnHeader sortDirection={sortDirection}>
											用户名
										</Table.SortableColumnHeader>
									)}
								</Table.Column>
								<Table.Column id="role">角色</Table.Column>
								<Table.Column id="banned">状态</Table.Column>
								<Table.Column allowsSorting id="last_login_at">
									{({ sortDirection }) => (
										<Table.SortableColumnHeader sortDirection={sortDirection}>
											最近登录
										</Table.SortableColumnHeader>
									)}
								</Table.Column>
								<Table.Column allowsSorting id="created_at">
									{({ sortDirection }) => (
										<Table.SortableColumnHeader sortDirection={sortDirection}>
											注册时间
										</Table.SortableColumnHeader>
									)}
								</Table.Column>
								<Table.Column id="actions">操作</Table.Column>
							</Table.Header>
							<Table.Body
								renderEmptyState={() => (
									<EmptyState
										title="没有匹配的用户"
										description="尝试调整搜索关键词或封禁状态筛选。"
										className="border-0 bg-transparent py-8"
									/>
								)}
							>
								{loading ? (
									<TableSkeletonRows columns={7} />
								) : (
									rows.map(user => {
										const isSelf = user.ID === currentUser?.ID;
										const manageable = canManageUser(user);
										return (
											<Table.Row key={user.ID} id={user.ID}>
												<Table.Cell>
													<span className="font-mono text-xs">{user.ID}</span>
												</Table.Cell>
												<Table.Cell>
													<span className="text-sm font-medium">
														{user.username}
														{isSelf && (
															<span className="ms-1.5 text-xs text-muted">
																（自己）
															</span>
														)}
													</span>
												</Table.Cell>
												<Table.Cell>
													<RoleChip role={user.role} />
												</Table.Cell>
												<Table.Cell>
													<Chip
														size="sm"
														variant="soft"
														color={user.banned ? 'danger' : 'success'}
													>
														{user.banned ? '已封禁' : '正常'}
													</Chip>
												</Table.Cell>
												<Table.Cell>
													<span
														title={
															user.last_login_at
																? Times.formatDate(user.last_login_at)
																: undefined
														}
														className="text-sm"
													>
														{user.last_login_at
															? Times.formatFromNow(user.last_login_at)
															: '从未登录'}
													</span>
												</Table.Cell>
												<Table.Cell>
													<span
														title={Times.formatDate(user.CreatedAt)}
														className="text-sm"
													>
														{Times.formatDate(user.CreatedAt, 'YYYY-MM-DD')}
													</span>
												</Table.Cell>
												<Table.Cell>
													{isSelf ? (
														<span className="text-xs text-muted">—</span>
													) : (
														<div className="flex flex-wrap items-center gap-1">
															{canChangeRole && (
																<Button
																	size="sm"
																	variant="ghost"
																	onPress={() => openRoleDialog(user)}
>
																	<ShieldCheckIcon className="size-3.5" />
																	权限
																</Button>
															)}
															{manageable ? (
																user.banned ? (
																	<Button
																		size="sm"
																		variant="tertiary"
																		onPress={() =>
																			openBanConfirm(user, 'unban')
																		}
																	>
																		<UndoIcon className="size-3.5" />
																		取消封禁
																	</Button>
																) : (
																	<Button
																		size="sm"
																		variant="danger-soft"
																		onPress={() =>
																			openBanConfirm(user, 'ban')
																		}
																	>
																		<BanIcon className="size-3.5" />
																		封禁
																	</Button>
																)
															) : (
																<span className="text-xs text-muted">
																	权限不足
																</span>
															)}
														</div>
													)}
												</Table.Cell>
											</Table.Row>
										);
									})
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
				open={createOpen}
				onOpenChange={open => {
					if (!open && !createLoading) setCreateOpen(false);
				}}
				title="创建用户"
				description="设置用户名、密码和初始权限。创建后可使用这里设置的密码登录。"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setCreateOpen(false)}
							isDisabled={createLoading}
						>
							取消
						</Button>
						<LoadingButton
							type="submit"
							form="admin-create-user-form"
							isPending={createLoading}
						>
							创建
						</LoadingButton>
					</>
				}
			>
				<form
					id="admin-create-user-form"
					className="flex flex-col gap-3"
					onSubmit={createForm.handleSubmit(handleCreateUser)}
				>
					<Form.StringInput
						name="username"
						label="用户名"
						required
						minlength={4}
						maxlength={12}
						control={createForm.control}
						rules={{
							pattern: {
								value: /^[A-Za-z0-9_]+$/,
								message: '只能包含英文字母、数字和下划线'
							}
						}}
					/>
					<Form.StringInput
						name="password"
						type="password"
						label="密码"
						required
						control={createForm.control}
					/>
					<p className="-mt-1 text-xs text-muted">
						管理员创建用户不校验密码复杂度，可设置便于记忆的临时密码。
					</p>
					<Select
						value={createRoleId}
						onChange={value => setCreateRoleId(String(value) as RoleId)}
						isDisabled={createLoading}
					>
						<Label>初始权限</Label>
						<Select.Trigger>
							<Select.Value />
							<Select.Indicator />
						</Select.Trigger>
						<Select.Popover>
							<ListBox>
								{createRoleOptions.map(option => (
									<ListBox.Item
										key={option.id}
										id={option.id}
										textValue={option.label}
									>
										{option.label}
										<ListBox.ItemIndicator />
									</ListBox.Item>
								))}
							</ListBox>
						</Select.Popover>
					</Select>
					{currentUser?.role === 'operator' && (
						<p className="text-xs text-muted">
							操作员最多可创建操作员权限的用户。
						</p>
					)}
				</form>
			</Dialog>

			<Dialog
				open={roleTarget !== null}
				onOpenChange={open => {
					if (!open && !roleLoading) setRoleTarget(null);
				}}
				title="权限变更"
				description={
					roleTarget ? `调整用户「${roleTarget.username}」的角色权限。` : undefined
				}
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setRoleTarget(null)}
							isDisabled={roleLoading}
						>
							取消
						</Button>
						<LoadingButton
							onPress={handleRoleChange}
							isPending={roleLoading}
							isDisabled={
								!roleTarget ||
								selectedRoleId === roleToId(roleTarget.role)
							}
						>
							保存
						</LoadingButton>
					</>
				}
			>
				<Select
					value={selectedRoleId}
					onChange={value => setSelectedRoleId(String(value) as RoleId)}
					isDisabled={roleLoading}
				>
					<Label>角色</Label>
					<Select.Trigger>
						<Select.Value />
						<Select.Indicator />
					</Select.Trigger>
					<Select.Popover>
						<ListBox>
							{ROLE_OPTIONS.map(option => (
								<ListBox.Item
									key={option.id}
									id={option.id}
									textValue={option.label}
								>
									{option.label}
									<ListBox.ItemIndicator />
								</ListBox.Item>
							))}
						</ListBox>
					</Select.Popover>
				</Select>
			</Dialog>

			<Dialog
				open={confirm !== null}
				onOpenChange={open => {
					if (!open && !confirmLoading) setConfirm(null);
				}}
				title={confirm?.title}
				description={confirm?.description}
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setConfirm(null)}
							isDisabled={confirmLoading}
						>
							取消
						</Button>
						<LoadingButton
							variant={confirm?.danger ? 'danger' : undefined}
							onPress={handleConfirm}
							isPending={confirmLoading}
						>
							{confirm?.confirmText}
						</LoadingButton>
					</>
				}
			/>
		</>
	);
}
