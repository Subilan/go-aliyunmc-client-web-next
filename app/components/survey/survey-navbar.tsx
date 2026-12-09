import { createContext, useContext, type ReactNode } from 'react';
import { PlayerNavbar, type NavbarItem } from '~/components/navbar';

/** 填写页用它把 navbar 的退出登录结果同步回页面内的身份状态。 */
export const SurveySessionContext = createContext<{
	onLoggedOut?: () => void;
	/** 公开问卷无需登录：退出登录后留在本页。 */
	logoutStays?: boolean;
	/** 身份查询是否完成；完成后才能可靠区分游客与登录用户。 */
	identityReady?: boolean;
}>({});

/**
 * 问卷页共用页头：首页作为站内导航项出现在品牌右侧，
 * 右侧身份由 UserContext 决定，未登录时展示登录按钮（登录后回到当前页）。
 */
export default function SurveyNavbar(props: {
	section?: string;
	tone?: 'glass';
	items?: NavbarItem[];
	/** 贴在页头底边的附加内容，随页头一起吸顶与回弹。 */
	bottomSlot?: ReactNode;
}) {
	const { onLoggedOut, logoutStays } = useContext(SurveySessionContext);

	const items: NavbarItem[] = [
		{ kind: 'route', label: '首页', to: '/', end: true },
		...(props.items ?? [])
	];

	// 公开问卷退出后留在本页继续以游客身份填写；站内问卷沿用默认的登录页跳转。
	const resolveLogoutTarget = logoutStays ? () => null : undefined;

	return (
		<PlayerNavbar
			section={props.section ?? '玩家中心'}
			tone={props.tone}
			items={items}
			resolveLogoutTarget={resolveLogoutTarget}
			onLoggedOut={onLoggedOut}
			bottomSlot={props.bottomSlot}
		/>
	);
}
