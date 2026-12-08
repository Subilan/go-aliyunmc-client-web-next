import { PlayerNavbar, type NavbarItem } from '~/components/navbar';

/**
 * 问卷页共用页头：首页作为站内导航项出现在品牌右侧，
 * 右侧身份由 UserContext 决定，未登录时展示登录按钮（登录后回到当前页）。
 */
export default function SurveyNavbar(props: {
	section?: string;
	tone?: 'glass';
	items?: NavbarItem[];
}) {
	const items: NavbarItem[] = [
		{ kind: 'route', label: '首页', to: '/', end: true },
		...(props.items ?? [])
	];

	return (
		<PlayerNavbar section={props.section ?? '玩家中心'} tone={props.tone} items={items} />
	);
}
