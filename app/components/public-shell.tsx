import type { ReactNode } from 'react';
import SurveyNavbar from '~/components/survey/survey-navbar';
import Footer from '~/footer';

/**
 * 公开页外壳：页头 + 内容区 + 页脚，不要求登录。
 * 页头是问卷 shared navbar：首页是站内导航项，右侧展示当前身份。
 */
export default function PublicShell(props: { section?: string; children: ReactNode }) {
	return (
		<div className="flex min-h-dvh flex-col bg-background">
			<SurveyNavbar section={props.section} />

			<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
				{props.children}
			</main>

			<Footer />
		</div>
	);
}
