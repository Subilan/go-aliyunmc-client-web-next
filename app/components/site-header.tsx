import { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
	Avatar,
	Button,
	Drawer,
	Dropdown,
	Label,
	Switch
} from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	BarChart3Icon,
	LogOutIcon,
	MenuIcon,
	MoonIcon,
	ShieldCheckIcon,
	SunIcon,
	UserRoundIcon
} from 'lucide-react';
import { ExternalLink } from 'pixelarticons/react/ExternalLink.js';
import { UserContext } from '~/contexts/user';
import { useTheme } from '~/contexts/theme';
import { Auth } from '~/utils/auth';
import Dialog from '~/components/dialog';

const EXTERNAL_LINKS = [
	{ label: '官网', href: 'https://seatide.net' },
	{ label: '月球', href: 'https://moon.seatide.net' },
	{ label: '文档', href: 'https://seatide.net/wiki' }
];

function Logo() {
	return (
		<Link to="/" className="flex items-center gap-2">
			<img
				src="/seatide-moon.svg"
				alt=""
				width={24}
				height={24}
				className="size-6 shrink-0"
				style={{ imageRendering: 'pixelated' }}
			/>
			<span className="font-minecraft text-lg leading-none tracking-tight">SEATiDE</span>
			<span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-muted opacity-40" />
			<span className="text-sm font-medium leading-none text-muted">玩家中心</span>
		</Link>
	);
}

function UserAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
	const user = useContext(UserContext);
	return (
		<Avatar size={size} color="accent">
			{user?.whitelist_uuid && (
				<Avatar.Image
					alt={user.whitelist_uuid}
					src={`https://minotar.net/helm/${user.whitelist_uuid}/96.png`}
				/>
			)}
			<Avatar.Fallback className="font-minecraft text-sm">
				{user?.username?.slice(0, 2).toUpperCase() ?? '?'}
			</Avatar.Fallback>
		</Avatar>
	);
}

function ThemeToggle() {
	const { isDark, toggle } = useTheme();
	return (
		<Button
			isIconOnly
			variant="ghost"
			aria-label={isDark ? '切换到浅色模式' : '切换到深色模式'}
			onPress={toggle}
		>
			{isDark ? <SunIcon className="size-5" /> : <MoonIcon className="size-5" />}
		</Button>
	);
}

export default function SiteHeader() {
	const user = useContext(UserContext);
	const { isDark, toggle } = useTheme();
	const navigate = useNavigate();
	const [menuOpen, setMenuOpen] = useState(false);
	const [logoutOpen, setLogoutOpen] = useState(false);
	const [loggingOut, setLoggingOut] = useState(false);
	const canAccessAdmin = user?.role === 'operator' || user?.role === 'superuser';

	async function handleLogout() {
		setLoggingOut(true);
		const ok = await Auth.logout();
		setLoggingOut(false);
		setLogoutOpen(false);
		if (ok) navigate('/lor');
		else toast.danger('退出登录失败，请稍后再试');
	}

	function go(to: string) {
		setMenuOpen(false);
		navigate(to);
	}

	return (
		<>
			<header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
				<div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
					<Logo />

					<nav aria-label="站点导航" className="ml-4 hidden items-center gap-0.5 md:flex">
						{EXTERNAL_LINKS.map(link => (
							<a
								key={link.href}
								href={link.href}
								target="_blank"
								rel="noreferrer"
								className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm text-muted hover:bg-surface-secondary hover:text-foreground"
							>
								{link.label}
								<ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
							</a>
						))}
					</nav>

					<div className="ml-auto flex items-center gap-1">
						<ThemeToggle />

						<div className="hidden md:block">
							<Dropdown>
								<Button
									variant="ghost"
									className="h-auto gap-2.5 rounded-full px-3.5 py-2"
									aria-label="账户菜单"
								>
									<UserAvatar size="sm" />
									<span className="max-w-28 truncate text-sm font-medium">
										{user?.username ?? '玩家'}
									</span>
								</Button>
								<Dropdown.Popover placement="bottom end">
									<Dropdown.Menu
										onAction={key => {
											if (key === 'stats') navigate(user?.whitelist_uuid ? `/stats/${user.whitelist_uuid}` : '/stats');
											if (key === 'profile') navigate('/profile');
											if (key === 'admin') navigate('/admin');
											if (key === 'logout') setLogoutOpen(true);
										}}
									>
										{canAccessAdmin && (
											<Dropdown.Item id="admin" textValue="管理控制台">
												<ShieldCheckIcon className="size-4 shrink-0" />
												<Label>管理控制台</Label>
											</Dropdown.Item>
										)}
										<Dropdown.Item id="stats" textValue="我的统计">
											<BarChart3Icon className="size-4 shrink-0" />
											<Label>我的统计</Label>
										</Dropdown.Item>
										<Dropdown.Item id="profile" textValue="个人资料">
											<UserRoundIcon className="size-4 shrink-0" />
											<Label>个人资料</Label>
										</Dropdown.Item>
										<Dropdown.Item id="logout" textValue="退出登录" variant="danger">
											<LogOutIcon className="size-4 shrink-0 text-danger" />
											<Label>退出登录</Label>
										</Dropdown.Item>
									</Dropdown.Menu>
								</Dropdown.Popover>
							</Dropdown>
						</div>

						<Button
							isIconOnly
							variant="ghost"
							className="md:hidden"
							aria-label="打开菜单"
							onPress={() => setMenuOpen(true)}
						>
							<MenuIcon className="size-5" />
						</Button>
					</div>
				</div>
			</header>

			<Drawer.Backdrop isOpen={menuOpen} onOpenChange={setMenuOpen}>
				<Drawer.Content placement="right">
					<Drawer.Dialog>
						<Drawer.CloseTrigger />
						<Drawer.Header>
							<Drawer.Heading>菜单</Drawer.Heading>
						</Drawer.Header>
						<Drawer.Body className="flex flex-col gap-6">
							<div className="flex items-center gap-3 rounded-2xl bg-surface-secondary p-3">
								<UserAvatar />
								<div className="min-w-0">
									<div className="truncate font-medium">{user?.username ?? '玩家'}</div>
									<div className="text-xs text-muted">
										{user?.whitelist_uuid ? '白名单已绑定' : '尚未绑定游戏账号'}
									</div>
								</div>
							</div>

							<div className="h-px bg-separator" />

							<nav aria-label="站点导航" className="flex flex-col gap-1">
								{EXTERNAL_LINKS.map(link => (
									<a
										key={link.href}
										href={link.href}
										target="_blank"
										rel="noreferrer"
										className="flex items-center justify-between rounded-xl px-2 py-2 text-sm text-muted hover:bg-surface-secondary hover:text-foreground"
									>
										{link.label}
										<ExternalLink aria-hidden="true" className="size-4 shrink-0" />
									</a>
								))}
							</nav>

							<div className="h-px bg-separator" />

							<Switch isSelected={isDark} onChange={toggle}>
								<Switch.Content>
									<Switch.Control>
										<Switch.Thumb />
									</Switch.Control>
									深色模式
								</Switch.Content>
							</Switch>

							<div className="mt-auto flex flex-col gap-2">
								{canAccessAdmin && (
									<Button
										variant="secondary"
										className="w-full justify-start"
										onPress={() => go('/admin')}
									>
										<ShieldCheckIcon className="size-4 text-accent" />
										管理控制台
									</Button>
								)}
								<Button
									variant="secondary"
									className="w-full justify-start"
									onPress={() =>
										go(user?.whitelist_uuid ? `/stats/${user.whitelist_uuid}` : '/stats')
									}
								>
									<BarChart3Icon className="size-4" />
									我的统计
								</Button>
								<Button
									variant="secondary"
									className="w-full justify-start"
									onPress={() => go('/profile')}
								>
									<UserRoundIcon className="size-4" />
									个人资料
								</Button>
								<Button
									variant="danger-soft"
									className="w-full justify-start"
									onPress={() => {
										setMenuOpen(false);
										setLogoutOpen(true);
									}}
								>
									<LogOutIcon className="size-4" />
									退出登录
								</Button>
							</div>
						</Drawer.Body>
					</Drawer.Dialog>
				</Drawer.Content>
			</Drawer.Backdrop>

			<Dialog
				open={logoutOpen}
				onOpenChange={setLogoutOpen}
				title="退出登录"
				description="确定要退出当前账号吗？"
				size="sm"
				footer={
					<>
						<Button
							variant="tertiary"
							onPress={() => setLogoutOpen(false)}
							isDisabled={loggingOut}
						>
							取消
						</Button>
						<Button variant="danger" onPress={handleLogout} isPending={loggingOut}>
							退出登录
						</Button>
					</>
				}
			/>
		</>
	);
}