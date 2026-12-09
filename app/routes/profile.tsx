import { useContext, useEffect, useRef, useState } from 'react';
import { useRevalidator } from 'react-router';
import type { MetaArgs } from 'react-router';
import {
	Avatar,
	Button,
	Card,
	Chip,
	FieldError,
	Input,
	Label,
	Skeleton,
	TextField,
	} from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	ExternalLinkIcon,
	IdCardIcon,
	KeyRoundIcon,
	MessagesSquareIcon,
	PencilIcon,
	RefreshCwIcon,
	ShieldCheckIcon,
	SlidersHorizontalIcon,
	Trash2Icon
} from 'lucide-react';
import { User } from 'pixelarticons/react/User.js';
import PageHeader from '~/components/page-header';
import SettingsCard from '~/components/settings-card';
import PreferenceSwitch from '~/components/preference-switch';
import { UserContext } from '~/contexts/user';
import type { Preferences } from '~/types/Preferences';
import type { ForumAccount } from '~/types/ForumAccount';
import { useForm, type FieldErrors } from 'react-hook-form';
import { Req } from '~/utils/requests/Req';
import { Auth } from '~/utils/auth';
import { Form } from '~/components/form/Form';
import { Times } from '~/utils/times';
import { navigate } from '~/utils/navigate';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';

// 论坛没有独立注册页：首次用当前账号登录即开通论坛账号。
const FORUM_URL = 'https://moon.seatide.net';

interface ChangePasswordPayload {
	oldPassword: string;
	newPassword: string;
	newPasswordConfirm: string;
}

export function meta({}: MetaArgs) {
	return [
		{ title: '个人资料 - Seatide 玩家中心' },
		{ name: 'description', content: '管理你的账号信息、游戏账号绑定与偏好设置。' }
	];
}

function userRoleText(role: string) {
	switch (role) {
		case '':
			return '玩家';
		case 'operator':
			return '管理员';
		case 'superuser':
			return '超级用户';
		default:
			return '玩家';
	}
}


export default function Profile() {
	const user = useContext(UserContext);
	const revalidator = useRevalidator();
	const [passwordOpen, setPasswordOpen] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [loading, setLoading] = useState(false);
	const [deleteLoading, setDeleteLoading] = useState(false);
	const [whitelistName, setWhitelistName] = useState('');
	const [bindOpen, setBindOpen] = useState(false);
	const [bindLoading, setBindLoading] = useState(false);
	const [unbindLoading, setUnbindLoading] = useState(false);
	const [refreshNameLoading, setRefreshNameLoading] = useState(false);
	const [refreshNameOpen, setRefreshNameOpen] = useState(false);
	const [unbindOpen, setUnbindOpen] = useState(false);
	const [prefs, setPrefs] = useState<Preferences | null>(null);
	const [prefsSaving, setPrefsSaving] = useState(false);
	const [forumAccount, setForumAccount] = useState<ForumAccount | null>(null);
	const [forumLoading, setForumLoading] = useState(true);
	const [forumError, setForumError] = useState<string | null>(null);
	const [nicknameOpen, setNicknameOpen] = useState(false);
	const [nicknameDraft, setNicknameDraft] = useState('');
	const [nicknameSaving, setNicknameSaving] = useState(false);
	const passwordFormRef = useRef<HTMLFormElement>(null);

	const { control, handleSubmit, reset } = useForm<ChangePasswordPayload>();

	useEffect(() => {
		Req.getPreferences().then(({ data }) => {
			if (data) setPrefs(data);
		});
	}, []);

	useEffect(() => {
		void loadForumAccount();
	}, []);

	async function loadForumAccount() {
		setForumLoading(true);
		setForumError(null);
		const { data, error } = await Req.getForumAccount();
		setForumLoading(false);
		if (error !== null || !data) {
			setForumError(error ?? '无法加载论坛账号信息');
			return;
		}
		setForumAccount(data);
	}

	function openForum() {
		window.open(FORUM_URL, '_blank', 'noopener,noreferrer');
	}

	function openNicknameDialog() {
		setNicknameDraft(forumAccount?.nickname ?? '');
		setNicknameOpen(true);
	}

	function onNicknameOpenChange(open: boolean) {
		// 保存进行中不允许关闭，避免弹窗状态与请求结果不一致。
		if (!open && nicknameSaving) return;
		setNicknameOpen(open);
	}

	async function onSaveNickname() {
		if (!forumAccount || nicknameSaving) return;
		const next = nicknameDraft.trim();
		setNicknameSaving(true);
		const { data, error } = await Req.updateForumAccountNickname(next || null);
		setNicknameSaving(false);
		if (error !== null || !data) {
			toast.danger(error ?? '保存失败');
			return;
		}
		// 用接口返回的最新状态回填，不在本地推测昵称。
		setForumAccount(data);
		setNicknameOpen(false);
		toast.success('论坛昵称已更新');
	}

	async function togglePreference(key: keyof Preferences) {
		if (!prefs) return;
		const next = { ...prefs, [key]: !prefs[key] };
		setPrefsSaving(true);
		// 请求超过 1 秒仍未返回时才显示 loading toast，快速完成时保持原来的结束提示。
		let loadingToastId: string | null = null;
		const loadingTimer = window.setTimeout(() => {
			loadingToastId = toast('正在保存偏好设置…', { isLoading: true, timeout: 0 });
		}, 1000);
		const ok = await Req.updatePreferences(next);
		window.clearTimeout(loadingTimer);
		setPrefsSaving(false);
		if (ok) {
			setPrefs(next);
			if (loadingToastId)
				toast.update(loadingToastId, '偏好设置已更新', { variant: 'success' });
			else toast.success('偏好设置已更新');
		} else {
			if (loadingToastId)
				toast.update(loadingToastId, '保存失败', { variant: 'danger' });
			else toast.danger('保存失败');
		}
	}

	function onPasswordOpenChange(open: boolean) {
		// 密码修改请求进行中时不允许关闭，避免表单状态与请求结果不一致。
		if (!open && loading) return;
		setPasswordOpen(open);
		if (!open) reset();
	}

	async function onSubmit(data: ChangePasswordPayload) {
		setLoading(true);
		const { error } = await Req.changePassword(data.oldPassword, data.newPassword);
		setLoading(false);
		if (error === null) {
			toast.success('密码修改成功');
			reset();
			setPasswordOpen(false);
		} else {
			toast.danger(typeof error === 'string' ? error : '修改失败');
		}
	}

	function onSubmitInvalid(errors: FieldErrors<ChangePasswordPayload>) {
		const first = Object.values(errors)[0];
		toast.danger(
			typeof first?.message === 'string' ? first.message : '请检查填写内容后再提交'
		);
	}

	async function onDeleteAccount() {
		setDeleteLoading(true);
		const ok = await Req.deleteAccount();
		setDeleteLoading(false);
		if (ok) {
			setDeleteOpen(false);
			await Auth.logout();
			navigate('/lor');
		} else {
			toast.danger('注销失败');
		}
	}

	async function onBindWhitelist() {
		const name = whitelistName.trim();
		if (!name) return;
		setBindLoading(true);
		const { error } = await Req.bindWhitelist(name);
		setBindLoading(false);
		if (error === null) {
			toast.success('白名单绑定成功');
			setWhitelistName('');
			setBindOpen(false);
			Auth.clearCache();
			revalidator.revalidate();
		} else {
			toast.danger(typeof error === 'string' ? error : '绑定失败');
		}
	}

	async function onUnbindWhitelist() {
		setUnbindLoading(true);
		const { error } = await Req.unbindWhitelist();
		setUnbindLoading(false);
		if (error === null) {
			toast.success('白名单解绑成功');
			setUnbindOpen(false);
			Auth.clearCache();
			revalidator.revalidate();
		} else {
			toast.danger(typeof error === 'string' ? error : '解绑失败');
		}
	}

	async function onRefreshWhitelistName() {
		if (refreshNameLoading) return;
		setRefreshNameLoading(true);
		const { data, error } = await Req.refreshWhitelistName();
		setRefreshNameLoading(false);
		if (error === null) {
			toast.success(data?.name ? `游戏名已刷新为 ${data.name}` : '游戏名已刷新');
			setRefreshNameOpen(false);
			Auth.clearCache();
			revalidator.revalidate();
		} else {
			toast.danger(typeof error === 'string' ? error : '刷新游戏名失败');
		}
	}

	if (!user) {
		return <div className="py-10 text-center text-sm text-muted">无法加载用户信息</div>;
	}

	const forumNickname = forumAccount?.nickname?.trim() ?? '';

	return (
		<>
			<div className="flex w-full flex-col gap-5">
				<PageHeader icon={<User shapeRendering="crispEdges" />} title="个人资料" />

				<Card className="p-5 sm:p-6">
					<Card.Content>
						<div className="flex items-center gap-4">
							<Avatar size="lg" color="accent">
								{user.whitelist_uuid && (
									<Avatar.Image
										alt={user.whitelist_uuid}
										src={`https://minotar.net/helm/${user.whitelist_uuid}/96.png`}
									/>
								)}
								<Avatar.Fallback className="font-minecraft">
									{user.username.slice(0, 2).toUpperCase()}
								</Avatar.Fallback>
							</Avatar>
							<div className="min-w-0 flex-1">
								<div className="truncate text-xl font-semibold">{user.username}</div>
								<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
									<span className="text-xs text-muted">
										注册于 {Times.formatDate(user.CreatedAt)} · 上次登录于{' '}
										{user.last_login_at
											? Times.formatDate(user.last_login_at)
											: '—'}
									</span>
									<span aria-hidden className="text-xs text-muted">
										·
									</span>
									<Chip
										size="sm"
										variant="soft"
										color={user.role === '' ? 'default' : 'accent'}
									>
										{userRoleText(user.role)}
									</Chip>
									<span aria-hidden className="text-xs text-muted">
										·
									</span>
									<Chip
										size="sm"
										variant="soft"
										color={user.whitelist_uuid ? 'success' : 'warning'}
									>
										{user.whitelist_uuid ? '白名单已绑定' : '未绑定游戏账号'}
									</Chip>
								</div>
							</div>
						</div>
					</Card.Content>
				</Card>

				<SettingsCard icon={IdCardIcon} title="游戏账号">
					{user.whitelist_uuid ? (
						<div className="flex flex-wrap items-center justify-between gap-3">
							<div className="min-w-0">
								<div className="truncate text-sm font-medium">
									{user.whitelist_name || user.whitelist_uuid}
								</div>
								<div className="mt-0.5 break-all font-mono text-xs text-muted">
									{user.whitelist_uuid}
								</div>
							</div>
							<div className="ml-auto flex shrink-0 items-center gap-2">
								<Button
									variant="secondary"
									size="sm"
									onPress={() => setRefreshNameOpen(true)}
									isDisabled={unbindLoading}
								>
									<RefreshCwIcon className="size-4" />
									刷新游戏名
								</Button>
								<Button
									variant="danger-soft"
									size="sm"
									onPress={() => setUnbindOpen(true)}
									isDisabled={unbindLoading || refreshNameLoading}
								>
									解绑
								</Button>
							</div>
						</div>
					) : (
						<div className="flex items-center justify-between gap-3">
							<div className="min-w-0">
								<div className="text-sm font-medium">绑定白名单</div>
								<p className="mt-0.5 text-xs leading-relaxed text-muted">
									绑定你自己的 Minecraft 游戏名后才能启动游戏。
								</p>
							</div>
							<Button className="shrink-0" onPress={() => setBindOpen(true)}>
								绑定
							</Button>
						</div>
					)}
				</SettingsCard>

				<SettingsCard icon={MessagesSquareIcon} title="月球账号">
					{forumLoading ? (
						<div className="flex items-center justify-between gap-3">
							<div className="flex-1 space-y-2">
								<Skeleton className="h-4 w-28 rounded-lg" />
								<Skeleton className="h-3 w-56 rounded-lg" />
							</div>
							<Skeleton className="h-9 w-24 rounded-full" />
						</div>
					) : forumError ? (
						<div className="flex items-center justify-between gap-3">
							<p className="text-xs text-muted">{forumError}</p>
							<Button size="sm" variant="secondary" onPress={loadForumAccount}>
								重试
							</Button>
						</div>
					) : forumAccount?.has_account ? (
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div className="min-w-0">
								<div className="truncate text-sm font-medium">
									{forumNickname || user.username}
								</div>
								{forumAccount.joined_at && (
									<p className="mt-0.5 text-xs leading-relaxed text-muted">
										加入于 {Times.formatDate(forumAccount.joined_at)}
									</p>
								)}
							</div>
							<div className="flex shrink-0 flex-wrap items-center gap-2">
								<Button variant="secondary" onPress={openNicknameDialog}>
									<PencilIcon className="size-4" />
									{forumNickname ? '修改昵称' : '添加昵称'}
								</Button>
								<Button variant="tertiary" onPress={openForum}>
									<ExternalLinkIcon className="size-4" />
									转到月球
								</Button>
							</div>
						</div>
					) : (
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div className="min-w-0">
								<div className="text-sm font-medium">暂未开通</div>
								<p className="mt-0.5 text-xs leading-relaxed text-muted">
									你可以直接使用玩家中心账号登录月球论坛，参与交流。
								</p>
							</div>
							<Button variant="secondary" className="shrink-0" onPress={openForum}>
								<ExternalLinkIcon className="size-4" />
								转到月球
							</Button>
						</div>
					)}
				</SettingsCard>

				<SettingsCard icon={SlidersHorizontalIcon} title="偏好设置">
					<div className="flex flex-col divide-y divide-separator">
						<div className="pb-4">
							<PreferenceSwitch
								title="参与排行榜"
								description="允许自己的游戏名出现在服务器排行榜中。"
								selected={prefs?.leaderboard_opt_in ?? false}
								onChange={() => togglePreference('leaderboard_opt_in')}
								disabled={prefs === null || prefsSaving}
							/>
						</div>
						<div className="pt-4">
							<PreferenceSwitch
								title="统计页面保持私密"
								description="开启后，其他玩家无法访问你的游戏统计页面。"
								selected={prefs?.disallow_public_game_stats ?? false}
								onChange={() => togglePreference('disallow_public_game_stats')}
								disabled={prefs === null || prefsSaving}
							/>
						</div>
					</div>
				</SettingsCard>

				<SettingsCard icon={ShieldCheckIcon} title="账号安全">
					<div className="flex flex-col divide-y divide-separator">
						<div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
							<div className="min-w-0">
								<div className="text-sm font-medium">登录密码</div>
								<p className="mt-0.5 text-xs leading-relaxed text-muted">
									定期更换密码可以更好地保护你的账号安全。
								</p>
							</div>
							<Button
								variant="secondary"
								className="shrink-0"
								onPress={() => setPasswordOpen(true)}
							>
								<KeyRoundIcon className="size-4" />
								修改密码
							</Button>
						</div>
						<div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
							<div className="min-w-0">
								<div className="text-sm font-medium text-danger">删除账户</div>
								<p className="mt-0.5 text-xs leading-relaxed text-muted">
									删除后账号数据将被移除，用户名无法再次使用。
								</p>
							</div>
							<Button
								variant="danger-soft"
								className="shrink-0"
								onPress={() => setDeleteOpen(true)}
							>
								<Trash2Icon className="size-4" />
								删除账户
							</Button>
						</div>
					</div>
				</SettingsCard>
			</div>

			<Dialog
				open={passwordOpen}
				onOpenChange={onPasswordOpenChange}
				title="修改密码"
				description="输入当前密码，并设置 8–20 位的新密码。"
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => onPasswordOpenChange(false)}
							isDisabled={loading}
						>
							取消
						</Button>
						<LoadingButton
							onPress={() => passwordFormRef.current?.requestSubmit()}
							isPending={loading}
							isDisabled={loading}
						>
							确认修改
						</LoadingButton>
					</>
				}
			>
				<form
					ref={passwordFormRef}
					className="flex flex-col gap-4"
					noValidate
					onSubmit={handleSubmit(onSubmit, onSubmitInvalid)}
				>
					<Form.StringInput
						name="oldPassword"
						label="原密码"
						type="password"
						required
						autoComplete="current-password"
						control={control}
					/>
					<Form.StringInput
						name="newPassword"
						label="新密码"
						type="password"
						required
						minlength={8}
						maxlength={20}
						autoComplete="new-password"
						control={control}
					/>
					<Form.StringInput
						name="newPasswordConfirm"
						label="确认新密码"
						type="password"
						required
						autoComplete="new-password"
						control={control}
						rules={{
							validate(value, formValues) {
								if (value !== formValues.newPassword) return '两次密码不匹配';
								return undefined;
							}
						}}
					/>
				</form>
			</Dialog>

			<Dialog
				open={deleteOpen}
				onOpenChange={setDeleteOpen}
				title="删除账户"
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setDeleteOpen(false)}
							isDisabled={deleteLoading}
						>
							取消
						</Button>
						<LoadingButton
							variant="danger"
							onPress={onDeleteAccount}
							isPending={deleteLoading}
						>
							确认删除
						</LoadingButton>
					</>
				}
			>
				<p className="text-sm leading-relaxed text-muted">
					确定要删除账户吗？此操作不可撤销，你的账号数据将被删除，且用户名无法重复使用。
				</p>
			</Dialog>

			<Dialog
				open={bindOpen}
				onOpenChange={open => {
					if (!open && bindLoading) return;
					setBindOpen(open);
					if (!open) setWhitelistName('');
				}}
				title="绑定白名单"
				description="请务必填写你自己的游戏账号，否则可能导致账号被封禁。"
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => {
								setBindOpen(false);
								setWhitelistName('');
							}}
							isDisabled={bindLoading}
						>
							取消
						</Button>
						<LoadingButton
							onPress={onBindWhitelist}
							isPending={bindLoading}
							isDisabled={bindLoading || !whitelistName.trim()}
						>
							确认绑定
						</LoadingButton>
					</>
				}
			>
				<TextField value={whitelistName} onChange={setWhitelistName} fullWidth isRequired>
					<Label>Minecraft 游戏名</Label>
					<Input
						placeholder="区分大小写"
						onKeyDown={e => {
							if (e.key === 'Enter') onBindWhitelist();
						}}
					/>
					<FieldError />
				</TextField>
			</Dialog>

			<Dialog
				open={refreshNameOpen}
				onOpenChange={open => {
					if (!open && refreshNameLoading) return;
					setRefreshNameOpen(open);
				}}
				title="刷新游戏名"
				description="从 Mojang 查询当前游戏名，并更新玩家中心使用的名称。"
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setRefreshNameOpen(false)}
							isDisabled={refreshNameLoading}
						>
							取消
						</Button>
						<LoadingButton
							onPress={onRefreshWhitelistName}
							isPending={refreshNameLoading}
							leadingIcon={<RefreshCwIcon className="size-4" />}
						>
							确认刷新
						</LoadingButton>
					</>
				}
			>
				<div className="space-y-3 text-sm leading-relaxed text-muted">
					<p>
						白名单绑定以 UUID 为唯一标识。更改 Minecraft 游戏名后 UUID
						不会变化，但玩家中心缓存的名称可能仍显示旧名。
					</p>
					<p>
						刷新会按当前绑定的 UUID 向 Mojang 查询最新名称，用于个人资料、排行榜、个人统计和聊天等功能显示。
					</p>
					<p>该操作不会修改绑定关系，也不会解绑游戏账号。</p>
				</div>
			</Dialog>

			<Dialog
				open={unbindOpen}
				onOpenChange={setUnbindOpen}
				title="解绑白名单"
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setUnbindOpen(false)}
							isDisabled={unbindLoading}
						>
							取消
						</Button>
						<LoadingButton
							variant="danger"
							onPress={onUnbindWhitelist}
							isPending={unbindLoading}
						>
							确认解绑
						</LoadingButton>
					</>
				}
			>
				<p className="text-sm leading-relaxed text-muted">
					解绑后，你将暂时无法启动游戏、使用聊天室和查看个人统计。之后可以重新绑定。
				</p>
			</Dialog>

			<Dialog
				open={nicknameOpen}
				onOpenChange={onNicknameOpenChange}
				title="修改论坛昵称"
				description="昵称最多 32 个字符；留空则使用用户名。"
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => onNicknameOpenChange(false)}
							isDisabled={nicknameSaving}
						>
							取消
						</Button>
						<LoadingButton
							onPress={onSaveNickname}
							isPending={nicknameSaving}
							isDisabled={
								nicknameSaving ||
								nicknameDraft.trim() === (forumAccount?.nickname ?? '').trim()
							}
						>
							保存
						</LoadingButton>
					</>
				}
			>
				<TextField value={nicknameDraft} onChange={setNicknameDraft} fullWidth>
					<Label>论坛昵称</Label>
					<Input
						placeholder={user.username}
						maxLength={32}
						onKeyDown={e => {
							if (e.key === 'Enter') onSaveNickname();
						}}
					/>
					<FieldError />
				</TextField>
			</Dialog>
		</>
	);
}
