import { useContext, useState, type ComponentType, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Avatar, Button, Drawer, Dropdown, Label } from '@heroui/react';
import {
	ArrowLeftIcon,
	BarChart3Icon,
	ClipboardListIcon,
	LayoutDashboardIcon,
	ListChecksIcon,
	LogInIcon,
	LogOutIcon,
	MegaphoneIcon,
	MenuIcon,
	ServerIcon,
	ShieldCheckIcon,
	UserCheckIcon,
	UserRoundIcon,
	UsersIcon
} from 'lucide-react';
import { ExternalLink } from 'pixelarticons/react/ExternalLink.js';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';
import ThemeToggle from '~/components/theme-toggle';
import { UserContext } from '~/contexts/user';
import { Auth } from '~/utils/auth';
import { buildLoginPath, LOGIN_PATH } from '~/utils/login-redirect';
import { roleLabel } from '~/types/User';
import { toast } from '~/utils/toast';

type Icon = ComponentType<{ className?: string }>;

/** 顶栏导航项：站内与站外共用尺寸、字重与交互反馈。 */
const NAV_ITEM_CLASS =
	'flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors';
/** 抽屉导航项：站内与站外共用行高与内边距。 */
const DRAWER_ITEM_CLASS =
	'flex items-center gap-3 rounded-xl px-4 py-3 text-left text-base font-medium transition-colors';
const ITEM_IDLE_CLASS = 'text-muted hover:bg-surface-secondary hover:text-foreground';
const ITEM_ACTIVE_CLASS = 'bg-accent-soft text-accent-soft-foreground';

/** 站内路由项：带图标的 NavLink，激活时高亮。 */
export interface NavbarRouteItem {
	kind: 'route';
	label: string;
	to: string;
	end?: boolean;
	icon?: Icon;
}

/** 站外链接项：新窗口打开。 */
export interface NavbarExternalItem {
	kind: 'external';
	label: string;
	href: string;
}

export type NavbarItem = NavbarRouteItem | NavbarExternalItem;

/** 账户菜单项；退出登录由 navbar 自己追加，不放在这里。 */
export interface NavbarMenuItem {
	label: string;
	icon: Icon;
	danger?: boolean;
	onSelect: () => void;
}

export interface NavbarProps {
	/** 品牌后的分区名；省略则不渲染分隔线与分区名。 */
	section?: string;
	/** 品牌链接目标。 */
	homeTo: string;
	/** 内容区最大宽度，与对应 layout 的 main 对齐。 */
	maxWidth?: string;
	/** 导航项；空数组表示没有导航。 */
	items?: NavbarItem[];
	/** 头像图片地址；缺省用用户名首字母。 */
	avatarSrc?: string;
	/** 账户名缺省文案。 */
	fallbackLabel?: string;
	/** 右侧主操作按钮（管理端「返回玩家中心」）。 */
	primaryAction?: { label: string; icon?: Icon; onSelect: () => void };
	/** 账户菜单项；省略表示访客模式，右侧只展示登录按钮。 */
	accountMenu?: NavbarMenuItem[];
	/** 是否提供退出登录入口与确认弹窗。 */
	logout?: boolean;
	/** 退出登录成功后的去向；返回 null 留在当前页。省略时跳转登录页。 */
	resolveLogoutTarget?: () => string | null | Promise<string | null>;
	/** 退出登录成功后的回调（跳转与否都会触发）。 */
	onLoggedOut?: () => void;
	/** 是否显示主题切换。玻璃皮肤固定深色画布，不跟随主题。 */
	showThemeToggle?: boolean;
	/** 玻璃皮肤：只替换配色，模糊、吸顶与侧边菜单逻辑保持不变。 */
	tone?: 'glass';
	/** 贴在页头底边的附加内容（如问卷完成进度条）；随页头一起吸顶与回弹。 */
	bottomSlot?: ReactNode;
}

/**
 * 全站唯一的 navbar 实现。玩家端与管理端只是不同的 props 组合；
 * 模糊吸顶页头、hamburger 侧边菜单、头像与退出登录的行为在此统一。
 */
export function Navbar(props: NavbarProps) {
	const user = useContext(UserContext);
	const navigate = useNavigate();
	const location = useLocation();
	const [menuOpen, setMenuOpen] = useState(false);
	const [logoutOpen, setLogoutOpen] = useState(false);
	const [loggingOut, setLoggingOut] = useState(false);

	const { items = [], accountMenu, logout = false } = props;
	const username = user?.username ?? props.fallbackLabel ?? '玩家';
	const initials = username.slice(0, 2).toUpperCase();

	async function handleLogout() {
		setLoggingOut(true);
		const ok = await Auth.logout();
		setLoggingOut(false);
		setLogoutOpen(false);
		if (!ok) {
			toast.danger('退出登录失败，请稍后再试');
			return;
		}

		props.onLoggedOut?.();
		const target = props.resolveLogoutTarget
			? await props.resolveLogoutTarget()
			: LOGIN_PATH;
		if (target) navigate(target);
	}

	const accountItems: NavbarMenuItem[] = [
		...(accountMenu ?? []),
		...(logout
			? [
					{
						label: '退出登录',
						icon: LogOutIcon,
						danger: true,
						onSelect: () => setLogoutOpen(true)
					}
				]
			: [])
	];

	function renderAvatar(size: 'sm' | 'md') {
		return (
			<Avatar size={size} color="accent">
				{props.avatarSrc && <Avatar.Image alt="" src={props.avatarSrc} />}
				<Avatar.Fallback className="font-minecraft text-sm">{initials}</Avatar.Fallback>
			</Avatar>
		);
	}

	return (
		<>
			<header
				className={`sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl ${
					props.tone === 'glass' ? 'navbar-glass' : ''
				}`}
			>
				<div
					className={`mx-auto flex h-16 w-full items-center gap-3 px-4 ${
						props.maxWidth ?? 'max-w-6xl'
					}`}
				>
					<Link to={props.homeTo} className="flex min-w-0 items-center gap-2">
						<img
							src="/seatide-moon.svg"
							alt=""
							width={24}
							height={24}
							className="size-6 shrink-0"
							style={{ imageRendering: 'pixelated' }}
						/>
						<span className="font-minecraft text-lg leading-none tracking-tight">
							SEATiDE
						</span>
						{props.section && (
							<>
								<span
									aria-hidden="true"
									className="h-3.5 w-px shrink-0 bg-muted opacity-40"
								/>
								<span className="text-sm font-medium leading-none text-muted">
									{props.section}
								</span>
							</>
						)}
					</Link>

					{items.length > 0 && (
						<nav
							aria-label="站点导航"
							className="ml-4 hidden items-center gap-1 md:flex"
						>
							{items.map(item =>
								item.kind === 'external' ? (
									<a
										key={item.href}
										href={item.href}
										target="_blank"
										rel="noreferrer"
										className={`${NAV_ITEM_CLASS} ${ITEM_IDLE_CLASS}`}
									>
										{item.label}
										<ExternalLink aria-hidden="true" className="size-4 shrink-0" />
									</a>
								) : (
									<NavLink
										key={item.to}
										to={item.to}
										end={item.end ?? false}
										className={({ isActive }) =>
											`${NAV_ITEM_CLASS} ${
												isActive ? ITEM_ACTIVE_CLASS : ITEM_IDLE_CLASS
											}`
										}
									>
										{item.icon && <item.icon className="size-4" />}
										{item.label}
									</NavLink>
								)
							)}
						</nav>
					)}

					<div className="ml-auto flex items-center gap-1">
						{props.primaryAction && (
							<Button
								variant="ghost"
								size="sm"
								className="hidden lg:flex"
								onPress={props.primaryAction.onSelect}
							>
								{props.primaryAction.icon && (
									<props.primaryAction.icon className="size-4" />
								)}
								{props.primaryAction.label}
							</Button>
						)}

						{props.showThemeToggle !== false && <ThemeToggle />}

						{accountMenu ? (
							<>
								<div className="hidden md:block">
									<Dropdown>
										<Button
											variant="ghost"
											className="h-auto gap-2.5 rounded-full px-3.5 py-2"
											aria-label="账户菜单"
										>
											{renderAvatar('sm')}
											<span className="max-w-28 truncate text-sm font-medium">
												{username}
											</span>
										</Button>
										<Dropdown.Popover placement="bottom end">
											<Dropdown.Menu
												onAction={key => accountItems[Number(key)]?.onSelect()}
											>
												{accountItems.map((item, index) => (
													<Dropdown.Item
														key={item.label}
														id={String(index)}
														textValue={item.label}
														variant={item.danger ? 'danger' : undefined}
													>
														<item.icon
															className={`size-4 shrink-0 ${
																item.danger ? 'text-danger' : ''
															}`}
														/>
														<Label>{item.label}</Label>
													</Dropdown.Item>
												))}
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
							</>
						) : (
							<Button
								variant="primary"
								size="sm"
								className="ml-1 gap-1.5 rounded-full px-3.5"
								onPress={() =>
									navigate(buildLoginPath(location.pathname + location.search))
								}
							>
								<LogInIcon className="size-4" />
								登录
							</Button>
						)}
					</div>
				</div>
				{props.bottomSlot && (
					<div className="pointer-events-none absolute inset-x-0 top-full">
						{props.bottomSlot}
					</div>
				)}
			</header>

			{accountMenu && (
				<Drawer.Backdrop isOpen={menuOpen} onOpenChange={setMenuOpen}>
					<Drawer.Content placement="right">
						<Drawer.Dialog>
							<Drawer.Body className="flex flex-col gap-6">
								<div className="flex items-center gap-3 rounded-2xl bg-surface-secondary p-3">
									{renderAvatar('md')}
									<div className="min-w-0">
										<div className="truncate font-medium">{username}</div>
										<div className="text-xs text-muted">
											{roleLabel(user?.role)}
										</div>
									</div>
								</div>

								<div className="h-px bg-separator" />

								{items.length > 0 && (
									<nav aria-label="站点导航" className="flex flex-col gap-1">
										{items.map(item =>
											item.kind === 'external' ? (
												<a
													key={item.href}
													href={item.href}
													target="_blank"
													rel="noreferrer"
													className={`${DRAWER_ITEM_CLASS} justify-between ${ITEM_IDLE_CLASS}`}
												>
													{item.label}
													<ExternalLink
														aria-hidden="true"
														className="size-4 shrink-0"
													/>
												</a>
											) : (
												<NavLink
													key={item.to}
													to={item.to}
													end={item.end ?? false}
													onClick={() => setMenuOpen(false)}
													className={({ isActive }) =>
														`${DRAWER_ITEM_CLASS} ${
															isActive ? ITEM_ACTIVE_CLASS : ITEM_IDLE_CLASS
														}`
													}
												>
													{item.icon && <item.icon className="size-4" />}
													{item.label}
												</NavLink>
											)
										)}
									</nav>
								)}

								<div className="mt-auto flex flex-col gap-1">
									{accountItems.map(item => (
										<Button
											key={item.label}
											variant="ghost"
											className={`w-full justify-start gap-3 px-2 font-normal ${
												item.danger
													? 'text-danger'
													: 'text-muted hover:text-foreground'
											}`}
											onPress={() => {
												setMenuOpen(false);
												item.onSelect();
											}}
										>
											<item.icon className="size-4 shrink-0" />
											{item.label}
										</Button>
									))}
								</div>
							</Drawer.Body>
						</Drawer.Dialog>
					</Drawer.Content>
				</Drawer.Backdrop>
			)}

			{logout && (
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
							<LoadingButton
								variant="danger"
								onPress={handleLogout}
								isPending={loggingOut}
							>
								退出登录
							</LoadingButton>
						</>
					}
				/>
			)}
		</>
	);
}

const PLAYER_EXTERNAL_LINKS: NavbarItem[] = [
	{ kind: 'external', label: '官网', href: 'https://seatide.net' },
	{ kind: 'external', label: '月球', href: 'https://moon.seatide.net' },
	{ kind: 'external', label: '文档', href: 'https://seatide.net/wiki' }
];

/** 玩家端 navbar：站外入口 + 账户菜单（管理控制台条件出现）。 */
export function PlayerNavbar(props: {
	section?: string;
	/** 覆盖默认的站外入口；公开页传空数组。 */
	items?: NavbarItem[];
	tone?: 'glass';
	/** 退出登录成功后的去向；返回 null 留在当前页。省略时跳转登录页。 */
	resolveLogoutTarget?: () => string | null | Promise<string | null>;
	/** 退出登录成功后的回调（跳转与否都会触发）。 */
	onLoggedOut?: () => void;
	/** 贴在页头底边的附加内容，随页头一起吸顶与回弹。 */
	bottomSlot?: ReactNode;
}) {
	const user = useContext(UserContext);
	const navigate = useNavigate();
	const authenticated = user !== null;
	const canAccessAdmin = user?.role === 'operator' || user?.role === 'superuser';

	return (
		<Navbar
			section={props.section ?? '玩家中心'}
			homeTo="/"
			maxWidth="max-w-6xl"
			items={props.items ?? PLAYER_EXTERNAL_LINKS}
			avatarSrc={
				user?.whitelist_uuid
					? `https://minotar.net/helm/${user.whitelist_uuid}/96.png`
					: undefined
			}
			accountMenu={
				authenticated
					? [
							...(canAccessAdmin
								? [
										{
											label: '管理控制台',
											icon: ShieldCheckIcon,
											onSelect: () => navigate('/admin')
										}
									]
								: []),
							{
								label: '我的统计',
								icon: BarChart3Icon,
								onSelect: () =>
									navigate(
										user?.whitelist_uuid
											? `/stats/${user.whitelist_uuid}`
											: '/stats'
									)
							},
							{
								label: '个人资料',
								icon: UserRoundIcon,
								onSelect: () => navigate('/profile')
							}
						]
					: undefined
			}
			logout={authenticated}
			resolveLogoutTarget={props.resolveLogoutTarget}
			onLoggedOut={props.onLoggedOut}
			showThemeToggle={props.tone !== 'glass'}
			tone={props.tone}
			bottomSlot={props.bottomSlot}
		/>
	);
}

const ADMIN_NAV: NavbarItem[] = [
	{ kind: 'route', label: '概览', to: '/admin', end: true, icon: LayoutDashboardIcon },
	{ kind: 'route', label: '实例', to: '/admin/instances', icon: ServerIcon },
	{ kind: 'route', label: '任务', to: '/admin/tasks', icon: ListChecksIcon },
	{ kind: 'route', label: '用户', to: '/admin/users', icon: UsersIcon },
	{ kind: 'route', label: '白名单', to: '/admin/whitelist', icon: UserCheckIcon },
	{ kind: 'route', label: '问卷', to: '/admin/surveys', icon: ClipboardListIcon },
	{ kind: 'route', label: '更新日志', to: '/admin/changelogs', icon: MegaphoneIcon }
];

/** 管理端 navbar：站内分区导航 + 返回玩家中心与退出登录。 */
export function AdminNavbar() {
	const navigate = useNavigate();

	return (
		<Navbar
			section="管理端"
			homeTo="/admin"
			maxWidth="max-w-7xl"
			items={ADMIN_NAV}
			fallbackLabel="管理员"
			primaryAction={{
				label: '返回玩家中心',
				icon: ArrowLeftIcon,
				onSelect: () => navigate('/')
			}}
			accountMenu={[
				{
					label: '返回玩家中心',
					icon: ArrowLeftIcon,
					onSelect: () => navigate('/')
				}
			]}
			logout
		/>
	);
}
