import { Link, Outlet, useMatches, useNavigate } from 'react-router';
import { Button } from '@heroui/react';
import ThemeToggle from '~/components/theme-toggle';
import Footer from '~/footer';

/**
 * 公开页布局：与玩家布局共用页头宽度、页脚和主题，但不要求登录。
 * 页面通过路由 `handle: { section }` 提供页头中的分区名。
 */
export default function PublicLayout() {
	const navigate = useNavigate();
	const section = useMatches()
		.map(match => (match.handle as { section?: string } | undefined)?.section)
		.find(Boolean);

	return (
		<div className="flex min-h-dvh flex-col bg-background">
			<header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
				<div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4">
					<Link to="/" className="flex items-center gap-2">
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
						{section && (
							<>
								<span
									aria-hidden="true"
									className="h-3.5 w-px shrink-0 bg-muted opacity-40"
								/>
								<span className="text-sm font-medium leading-none text-muted">
									{section}
								</span>
							</>
						)}
					</Link>
					<div className="ml-auto flex items-center gap-1">
						<ThemeToggle />
						<Button variant="ghost" size="sm" onPress={() => navigate('/')}>
							玩家中心
						</Button>
					</div>
				</div>
			</header>

			<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
				<Outlet />
			</main>

			<Footer />
		</div>
	);
}
