import { createHashRouter } from 'react-router';
import AppLayout, { appLoader } from '~/layout/app';
import AdminLayout, { adminLoader } from '~/layout/admin';
import RootLayout from '~/layout/root';
import { ErrorBoundary } from '~/root';
import AdminChangelogs from '~/routes/admin/changelogs';
import AdminInstances from '~/routes/admin/instances';
import AdminOverview from '~/routes/admin/overview';
import AdminTasks from '~/routes/admin/tasks';
import AdminUsers from '~/routes/admin/users';
import GameStatistics from '~/routes/game-statistics';
import Home from '~/routes/home';
import Leaderboard from '~/routes/leaderboard';
import Lor, { lorLoader } from '~/routes/lor';
import Profile from '~/routes/profile';
import StatsIndex from '~/routes/stats-index';
import TooltipDev from '~/routes/__tooltip-dev';
import Updates from '~/routes/updates';
import WebChat from '~/routes/web-chat';

export const router = createHashRouter([
	{
		path: '/',
		Component: RootLayout,
		ErrorBoundary: ErrorBoundary,
		children: [
			{
				path: 'lor',
				Component: Lor,
				loader: lorLoader.itself
			},
			{
				path: 'tooltip-dev',
				Component: TooltipDev
			},
			{
				// 独立的管理控制台，使用自己的导航与权限守卫。
				path: 'admin',
				Component: AdminLayout,
				loader: adminLoader.itself,
				children: [
					{ index: true, Component: AdminOverview },
					{ path: 'instances', Component: AdminInstances },
					{ path: 'tasks', Component: AdminTasks },
					{ path: 'users', Component: AdminUsers },
					{ path: 'changelogs', Component: AdminChangelogs }
				]
			},
			{
				Component: AppLayout,
				loader: appLoader.itself,
				children: [
					{
						path: '',
						Component: Home,
						index: true
					},
					{
						// 快捷入口：访问 /start 直接打开首页的「启动游戏」流程
						path: 'start',
						Component: Home
					},
					{
						path: 'stats',
						Component: StatsIndex
					},
					{
						path: 'stats/:uuid',
						Component: GameStatistics
					},
					{
						path: 'leaderboard',
						Component: Leaderboard
					},
					{
						path: 'chat',
						Component: WebChat
					},
					{
						path: 'updates',
						Component: Updates
					},
					{
						path: 'profile',
						Component: Profile
					}
				]
			}
		]
	}
]);