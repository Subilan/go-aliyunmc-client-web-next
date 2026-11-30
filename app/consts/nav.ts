export interface NavItem {
	label: string;
	to: string;
	match: (pathname: string) => boolean;
}

export const NAV_ITEMS: NavItem[] = [
	{ label: '首页', to: '/', match: pathname => pathname === '/' },
	{ label: '游戏统计', to: '/stats', match: pathname => pathname.startsWith('/stats') },
	{ label: '排行榜', to: '/leaderboard', match: pathname => pathname.startsWith('/leaderboard') },
	{ label: '更新日志', to: '/updates', match: pathname => pathname.startsWith('/updates') },
	{ label: '聊天', to: '/chat', match: pathname => pathname.startsWith('/chat') }
];