import type { ReactNode } from 'react';
import { PlayerNavbar } from '~/components/navbar';
import Footer from '~/footer';

/**
 * 公开页外壳：页头 + 内容区 + 页脚，不要求登录。
 * 页头就是玩家端 navbar 的访客形态（无账户菜单），
 * 页面只决定分区名。
 */
export default function PublicShell(props: { section?: string; children: ReactNode }) {
	return (
		<div className="flex min-h-dvh flex-col bg-background">
			<PlayerNavbar section={props.section} guest items={[]} />

			<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
				{props.children}
			</main>

			<Footer />
		</div>
	);
}
