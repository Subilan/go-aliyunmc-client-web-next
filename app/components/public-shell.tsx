import type { ReactNode } from 'react';
import SurveyIdentityBanner from '~/components/survey/survey-identity-banner';
import SurveyNavbar from '~/components/survey/survey-navbar';
import Footer from '~/footer';

/**
 * 公开页外壳：页头 + 内容区 + 页脚，不要求登录。
 * 页头是问卷 shared navbar：首页是站内导航项，右侧展示当前身份。
 */
export default function PublicShell(props: {
	section?: string;
	/** 公开问卷在页头下方展示当前填写身份。 */
	showIdentityBanner?: boolean;
	/** 贴在页头底边的附加内容（如问卷完成进度条）。 */
	bottomSlot?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="flex min-h-dvh flex-col bg-background">
			<SurveyNavbar section={props.section} bottomSlot={props.bottomSlot} />
			{props.showIdentityBanner && <SurveyIdentityBanner />}

			<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
				{props.children}
			</main>

			<Footer />
		</div>
	);
}
