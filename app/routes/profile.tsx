import { useContext, useEffect, useState } from 'react';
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
	Switch,
	TextField
} from '@heroui/react';
import {
	AlertTriangleIcon,
	IdCardIcon,
	KeyRoundIcon,
	ShieldCheckIcon,
	Trash2Icon
} from 'lucide-react';
import PageHeader from '~/components/page-header';
import { UserContext } from '~/contexts/user';
import type { Preferences } from '~/types/Preferences';
import { useForm } from 'react-hook-form';
import { Toast } from '~/root';
import { Req } from '~/utils/requests/Req';
import { Auth } from '~/utils/auth';
import { Form } from '~/components/form/Form';
import { Times } from '~/utils/times';
import { navigate } from '~/utils/navigate';
import Dialog from '~/components/dialog';

interface ChangePasswordPayload {
	oldPassword: string;
	newPassword: string;
	newPasswordConfirm: string;
}

export function meta({}: MetaArgs) {
	return [{ title: '个人资料 - Seatide' }];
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

function InfoRow(props: { label: string; value: string }) {
	return (
		<div className="flex items-start justify-between gap-4 border-b border-separator py-2.5 last:border-0">
			<span className="shrink-0 text-sm text-muted">{props.label}</span>
			<span className="break-all text-right text-sm font-medium">{props.value}</span>
		</div>
	);
}

function PreferenceSwitch(props: {
	title: string;
	description: string;
	selected: boolean;
	onChange: (value: boolean) => void;
	disabled?: boolean;
}) {
	return (
		<Switch
			isSelected={props.selected}
			onChange={props.onChange}
			isDisabled={props.disabled}
			className="w-full"
		>
			<Switch.Content className="flex-1">
				<Label>{props.title}</Label>
				<p className="mt-0.5 text-xs leading-relaxed text-muted">{props.description}</p>
			</Switch.Content>
			<Switch.Control>
				<Switch.Thumb />
			</Switch.Control>
		</Switch>
	);
}

export default function Profile() {
	const user = useContext(UserContext);
	const revalidator = useRevalidator();
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [loading, setLoading] = useState(false);
	const [deleteLoading, setDeleteLoading] = useState(false);
	const [whitelistName, setWhitelistName] = useState('');
	const [bindLoading, setBindLoading] = useState(false);
	const [unbindLoading, setUnbindLoading] = useState(false);
	const [unbindOpen, setUnbindOpen] = useState(false);
	const [prefs, setPrefs] = useState<Preferences | null>(null);
	const [prefsSaving, setPrefsSaving] = useState(false);

	const { control, handleSubmit, reset } = useForm<ChangePasswordPayload>();

	useEffect(() => {
		Req.getPreferences().then(({ data }) => {
			if (data) setPrefs(data);
		});
	}, []);

	async function togglePreference(key: keyof Preferences) {
		if (!prefs) return;
		const next = { ...prefs, [key]: !prefs[key] };
		setPrefsSaving(true);
		const ok = await Req.updatePreferences(next);
		setPrefsSaving(false);
		if (ok) setPrefs(next);
		else Toast.error('保存失败');
	}

	async function onSubmit(data: ChangePasswordPayload) {
		setLoading(true);
		const { error } = await Req.changePassword(data.oldPassword, data.newPassword);
		setLoading(false);
		if (error === null) {
			Toast.success('密码修改成功');
			reset();
		} else {
			Toast.error(typeof error === 'string' ? error : '修改失败');
		}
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
			Toast.error('注销失败');
		}
	}

	async function onBindWhitelist() {
		const name = whitelistName.trim();
		if (!name) return;
		setBindLoading(true);
		const { error } = await Req.bindWhitelist(name);
		setBindLoading(false);
		if (error === null) {
			Toast.success('白名单绑定成功');
			setWhitelistName('');
			Auth.clearCache();
			revalidator.revalidate();
		} else {
			Toast.error(typeof error === 'string' ? error : '绑定失败');
		}
	}

	async function onUnbindWhitelist() {
		setUnbindLoading(true);
		const { error } = await Req.unbindWhitelist();
		setUnbindLoading(false);
		if (error === null) {
			Toast.success('白名单解绑成功');
			setUnbindOpen(false);
			Auth.clearCache();
			revalidator.revalidate();
		} else {
			Toast.error(typeof error === 'string' ? error : '解绑失败');
		}
	}

	if (!user) {
		return <div className="py-10 text-center text-sm text-muted">无法加载用户信息</div>;
	}

	return (
		<>
			<PageHeader
				title="个人资料"
				description="管理你的账号、游戏绑定与游戏内隐私设置。"
			/>

			<div className="grid gap-5 lg:grid-cols-2">
				<Card>
					<Card.Header>
						<Card.Title>账号信息</Card.Title>
					</Card.Header>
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
							<div className="min-w-0">
								<div className="flex flex-wrap items-center gap-2">
									<span className="truncate text-lg font-semibold">{user.username}</span>
									<Chip size="sm" variant="soft" color={user.whitelist_uuid ? 'success' : 'warning'}>
										{user.whitelist_uuid ? '白名单已绑定' : '未绑定游戏账号'}
									</Chip>
								</div>
								<div className="mt-1 text-sm text-muted">{userRoleText(user.role)}</div>
							</div>
						</div>
						<div className="mt-5">
							<InfoRow label="用户 ID" value={String(user.ID)} />
							<InfoRow label="注册时间" value={Times.formatDate(user.CreatedAt)} />
							<InfoRow
								label="上次登录"
								value={user.last_login_at ? Times.formatDate(user.last_login_at) : '—'}
							/>
						</div>
					</Card.Content>
				</Card>

				<Card>
					<Card.Header>
						<div className="flex items-center gap-2">
							<IdCardIcon className="size-4 text-accent" />
							<Card.Title>游戏账号</Card.Title>
						</div>
					</Card.Header>
					<Card.Content>
						{user.whitelist_uuid ? (
							<div>
								<div className="mb-4 flex items-center gap-3 rounded-2xl bg-success-soft px-4 py-3">
									<ShieldCheckIcon className="size-5 shrink-0 text-success-soft-foreground" />
									<div>
										<div className="text-sm font-medium text-success-soft-foreground">
											已绑定白名单
										</div>
										<div className="mt-0.5 break-all font-mono text-xs text-muted">
											{user.whitelist_uuid}
										</div>
									</div>
								</div>
								<Button variant="danger-soft" onPress={() => setUnbindOpen(true)}>
									解绑游戏账号
								</Button>
							</div>
						) : (
							<div className="space-y-3">
								<div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft px-3.5 py-3 text-sm text-warning-soft-foreground">
									<AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
									<span>请务必填写你自己的游戏账号，否则可能导致账号被封禁。</span>
								</div>
								<TextField
									value={whitelistName}
									onChange={setWhitelistName}
									fullWidth
									isRequired
								>
									<Label>Minecraft 游戏名</Label>
									<Input
										placeholder="区分大小写"
										onKeyDown={e => {
											if (e.key === 'Enter') onBindWhitelist();
										}}
									/>
									<FieldError />
								</TextField>
								<div className="flex justify-end">
									<Button
										onPress={onBindWhitelist}
										isPending={bindLoading}
										isDisabled={!whitelistName.trim()}
									>
										绑定白名单
									</Button>
								</div>
							</div>
						)}
					</Card.Content>
				</Card>

				<Card>
					<Card.Header>
						<Card.Title>偏好设置</Card.Title>
						<Card.Description>这些设置会立即对排行榜和统计页面生效。</Card.Description>
					</Card.Header>
					<Card.Content className="space-y-5">
						<PreferenceSwitch
							title="参与排行榜"
							description="允许自己的游戏名出现在服务器排行榜中。"
							selected={prefs?.leaderboard_opt_in ?? false}
							onChange={() => togglePreference('leaderboard_opt_in')}
							disabled={prefs === null || prefsSaving}
						/>
						<div className="h-px bg-separator" />
						<PreferenceSwitch
							title="统计页面保持私密"
							description="关闭后，其他玩家无法访问你的游戏统计页面。"
							selected={prefs?.disallow_public_game_stats ?? false}
							onChange={() => togglePreference('disallow_public_game_stats')}
							disabled={prefs === null || prefsSaving}
						/>
					</Card.Content>
				</Card>

				<Card>
					<Card.Header>
						<div className="flex items-center gap-2">
							<KeyRoundIcon className="size-4 text-accent" />
							<Card.Title>修改密码</Card.Title>
						</div>
					</Card.Header>
					<Card.Content>
						<form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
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
							<div className="flex justify-end">
								<Button type="submit" isPending={loading}>
									确认修改
								</Button>
							</div>
						</form>
					</Card.Content>
				</Card>

				<Card className="border-danger/20 lg:col-span-2">
					<Card.Header>
						<div className="flex items-center gap-2">
							<Trash2Icon className="size-4 text-danger" />
							<Card.Title className="text-danger">危险操作</Card.Title>
						</div>
						<Card.Description>
							删除账户不可撤销，账号数据会被移除，用户名也无法再次使用。
						</Card.Description>
					</Card.Header>
					<Card.Content>
						<Button variant="danger-soft" onPress={() => setDeleteOpen(true)}>
							<Trash2Icon className="size-4" />
							删除账户
						</Button>
					</Card.Content>
				</Card>
			</div>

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
						<Button variant="danger" onPress={onDeleteAccount} isPending={deleteLoading}>
							确认删除
						</Button>
					</>
				}
			>
				<p className="text-sm leading-relaxed text-muted">
					确定要删除账户吗？此操作不可撤销，你的账号数据将被删除，且用户名无法重复使用。
				</p>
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
						<Button variant="danger" onPress={onUnbindWhitelist} isPending={unbindLoading}>
							确认解绑
						</Button>
					</>
				}
			>
				<p className="text-sm leading-relaxed text-muted">
					解绑后，你将暂时无法启动游戏、使用聊天室和查看个人统计。之后可以重新绑定。
				</p>
			</Dialog>
		</>
	);
}