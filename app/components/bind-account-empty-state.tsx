import { Button } from '@heroui/react';
import { IdCardIcon } from 'lucide-react';
import { useNavigate } from 'react-router';
import EmptyState from '~/components/empty-state';

// 统计、聊天室等需要游戏账号才能使用的页面共用同一个引导空状态。
export default function BindAccountEmptyState() {
	const navigate = useNavigate();

	return (
		<EmptyState
			icon={IdCardIcon}
			iconClassName="text-warning bg-warning-soft"
			title="还没有绑定游戏账号"
			description="前往个人资料绑定你的 Minecraft 游戏名，完成后即可使用全部功能。"
			action={<Button onPress={() => navigate('/profile')}>前往绑定</Button>}
			className="py-20"
		/>
	);
}