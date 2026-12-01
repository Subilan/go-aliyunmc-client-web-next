import type { ReactNode } from 'react';
import { Card } from '@heroui/react';
import type { LucideIcon } from 'lucide-react';

/**
 * 设置类页面的统一卡片外壳：标题图标 + 标题 + 内容。
 * 个人资料页的「游戏账号」「偏好设置」「账号安全」等板块共用它，
 * 保证各板块的内部排版一致，不会各自漂移。
 */
export default function SettingsCard(props: {
	icon: LucideIcon;
	title: string;
	children: ReactNode;
}) {
	const Icon = props.icon;

	return (
		<Card className="p-5 sm:p-6">
			<Card.Header>
				<div className="flex items-center gap-2">
					<Icon className="size-4 text-accent" />
					<Card.Title>{props.title}</Card.Title>
				</div>
			</Card.Header>
			<Card.Content>{props.children}</Card.Content>
		</Card>
	);
}
