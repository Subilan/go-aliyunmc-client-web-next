import { useContext, useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { Avatar, Button, Drawer, Dropdown, Label, Switch } from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	ArrowLeftIcon,
	LayoutDashboardIcon,
	ListChecksIcon,
	LogOutIcon,
	MegaphoneIcon,
	MenuIcon,
	MoonIcon,
	ServerIcon,
	ShieldCheckIcon,
	SunIcon,
	UsersIcon
} from 'lucide-react';
import { UserContext } from '~/contexts/user';
import { useTheme } from '~/contexts/theme';
import { Auth } from '~/utils/auth';
import Dialog from '~/components/dialog';

const ADMIN_NAV = [
	{ label: '概览', to: '/admin', end: true, icon: LayoutDashboardIcon },
	{ label: '实例', to: '/admin/instances', icon: ServerIcon },
	{ label: '任务', to: '/admin/tasks', icon: ListChecksIcon },
	{ label: '用户', to: '/admin/users', icon: UsersIcon },
	{ label: '更新日志', to: '/admin/changelogs', icon: MegaphoneIcon }
] as const;

function Logo() {
	return (
		<NavLink to="/admin" className="flex items-center gap-2">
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
			<span className="flex items-center gap-1 text-sm font-medium leading-none text-muted">
				<ShieldCheckIcon className="size-3.5" />
				管理端
			</span>
		</NavLink>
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

export default function AdminHeader() {
	const user = useContext(UserContext);
	const { isDark, toggle } = useTheme();
	const navigate = useNavigate();
	const [menuOpen, setMenuOpen] = useState(false);
	const [logoutOpen, setLogoutOpen] = useState(false);
	const [loggingOut, setLoggingOut] = useState(false);

	async function handleLogout() {
		setLoggingOut(true);
		const ok = await Auth.logout();
		setLoggingOut(false);
		setLogoutOpen(false);
		if (ok) navigate('/lor');
		else toast.danger('退出登录失败，请稍后再试');
	}

	return (
		<>
			<header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
				<div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
					<Logo />

					<nav className="ml-6 hidden items-center gap-1 md:flex">
						{ADMIN_NAV.map(item => {
							const Icon = item.icon;
							return (
								<NavLink
									key={item.to}
									to={item.to}
									end={'end' in item ? item.end : false}
									className={({ isActive }) =>
										'flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ' +
										(isActive
											? 'bg-accent-soft text-accent-soft-foreground'
											: 'text-muted hover:bg-surface-secondary hover:text-foreground')
									}
								>
									<Icon className="size-4" />
									{item.label}
								</NavLink>
							);
						})}
					</nav>

					<div className="ml-auto flex items-center gap-1">
						<Button
							variant="ghost"
							size="sm"
							className="hidden lg:flex"
							onPress={() => navigate('/')}
						>
							<ArrowLeftIcon className="size-4" />
							返回玩家中心
						</Button>
						<ThemeToggle />

						<div className="hidden md:block">
							<Dropdown>
								<Button
									variant="ghost"
									className="h-auto gap-2 rounded-full px-1.5 py-1.5"
									aria-label="账户菜单"
								>
									<Avatar size="sm" color="accent">
										<Avatar.Fallback className="font-minecraft text-sm">
											{user?.username?.slice(0, 2).toUpperCase() ?? '?'}
										</Avatar.Fallback>
									</Avatar>
									<span className="max-w-28 truncate text-sm font-medium">
										{user?.username ?? '管理员'}
									</span>
								</Button>
								<Dropdown.Popover placement="bottom end">
									<Dropdown.Menu
										onAction={key => {
											if (key === 'player') navigate('/');
											if (key === 'logout') setLogoutOpen(true);
										}}
									>
										<Dropdown.Item id="player" textValue="返回玩家中心">
											<ArrowLeftIcon className="size-4 shrink-0 text-muted" />
											<Label>返回玩家中心</Label>
										</Dropdown.Item>
										<Dropdown.Item id="logout" textValue="退出登录" variant="danger">
											<LogOutIcon className="size-4 shrink-0" />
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
							<Drawer.Heading>管理菜单</Drawer.Heading>
						</Drawer.Header>
						<Drawer.Body className="flex flex-col gap-6">
							<div className="flex items-center gap-3 rounded-2xl bg-surface-secondary p-3">
								<Avatar size="md" color="accent">
									<Avatar.Fallback className="font-minecraft text-sm">
										{user?.username?.slice(0, 2).toUpperCase() ?? '?'}
									</Avatar.Fallback>
								</Avatar>
								<div className="min-w-0">
									<div className="truncate font-medium">{user?.username ?? '管理员'}</div>
									<div className="text-xs text-muted">
										{user?.role === 'superuser' ? '超级用户' : '操作员'}
									</div>
								</div>
							</div>

							<nav className="flex flex-col gap-1">
								{ADMIN_NAV.map(item => {
									const Icon = item.icon;
									return (
										<NavLink
											key={item.to}
											to={item.to}
											end={'end' in item ? item.end : false}
											onClick={() => setMenuOpen(false)}
											className={({ isActive }) =>
												'flex items-center gap-3 rounded-xl px-4 py-3 text-left text-base font-medium transition-colors ' +
												(isActive
													? 'bg-accent-soft text-accent-soft-foreground'
													: 'hover:bg-surface-secondary')
											}
										>
											<Icon className="size-4" />
											{item.label}
										</NavLink>
									);
								})}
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
								<Button
									variant="secondary"
									className="w-full justify-start"
									onPress={() => {
										setMenuOpen(false);
										navigate('/');
									}}
								>
									<ArrowLeftIcon className="size-4" />
									返回玩家中心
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
