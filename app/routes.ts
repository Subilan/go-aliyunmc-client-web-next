import { createHashRouter } from 'react-router';
import AppLayout, { appLoader } from '~/layout/app';
import RootLayout from '~/layout/root';
import { ErrorBoundary } from '~/root';
import Home from '~/routes/home';

export const router = createHashRouter([
	{
		path: '/',
		Component: RootLayout,
		ErrorBoundary: ErrorBoundary,
		children: [
			{
				path: 'lor',
				lazy: () =>
					import('~/routes/lor').then(({ default: Component, lorLoader }) => ({
						Component,
						loader: lorLoader.itself
					}))
			},
			{
				// 公开问卷填写页：站内问卷未登录时由页面自身引导登录。页面按问卷皮肤
				// 自行选择公开页外壳或整页玻璃皮肤，因此不放在固定的公开布局下。
				path: 'survey/:token',
				lazy: () =>
					import('~/routes/survey-fill').then(({ default: Component }) => ({
						Component
					}))
			},
			{
				// 独立的管理控制台，使用自己的导航与权限守卫。
				path: 'admin',
				lazy: () =>
					import('~/layout/admin').then(
						({ default: Component, adminLoader }) => ({
							Component,
							loader: adminLoader.itself
						})
					),
				children: [
					{
						index: true,
						lazy: () =>
							import('~/routes/admin/overview').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'instances',
						lazy: () =>
							import('~/routes/admin/instances').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'tasks',
						lazy: () =>
							import('~/routes/admin/tasks').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'users',
						lazy: () =>
							import('~/routes/admin/users').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'whitelist',
						lazy: () =>
							import('~/routes/admin/whitelist').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'surveys',
						lazy: () =>
							import('~/routes/admin/surveys').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'surveys/:id/submissions',
						lazy: () =>
							import('~/routes/admin/survey-submissions').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'changelogs',
						lazy: () =>
							import('~/routes/admin/changelogs').then(
								({ default: Component }) => ({ Component })
							)
					}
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
						lazy: () =>
							import('~/routes/stats-index').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'stats/:uuid',
						lazy: () =>
							import('~/routes/game-statistics').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'leaderboard',
						lazy: () =>
							import('~/routes/leaderboard').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'chat',
						lazy: () =>
							import('~/routes/web-chat').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'updates',
						lazy: () =>
							import('~/routes/updates').then(
								({ default: Component }) => ({ Component })
							)
					},
					{
						path: 'profile',
						lazy: () =>
							import('~/routes/profile').then(
								({ default: Component }) => ({ Component })
							)
					}
				]
			}
		]
	}
]);
