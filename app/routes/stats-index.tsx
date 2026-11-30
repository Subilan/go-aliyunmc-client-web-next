import { useContext, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@heroui/react';
import { IdCardIcon } from 'lucide-react';
import { Analytics } from 'pixelarticons/react/Analytics.js';
import { UserContext } from '~/contexts/user';
import PageHeader from '~/components/page-header';
import EmptyState, { LoadingEmptyState } from '~/components/empty-state';

export default function StatsIndex() {
	const user = useContext(UserContext);
	const navigate = useNavigate();
	const uuid = user?.whitelist_uuid;

	useEffect(() => {
		if (uuid) navigate(`/stats/${uuid}`, { replace: true });
	}, [uuid, navigate]);

	if (uuid) return <LoadingEmptyState description="正在打开你的统计页面…" />;

	return (
		<>
			<PageHeader
				icon={<Analytics className="size-6" shapeRendering="crispEdges" />}
				title="我的统计"
				description="绑定游戏账号后，这里会展示你的冒险数据、成就和在线记录。"
			/>
			<EmptyState
				icon={IdCardIcon}
				iconClassName="text-warning bg-warning-soft"
				title="还没有绑定游戏账号"
				description="前往个人资料绑定你的 Minecraft 游戏名，即可查看个人统计。"
				action={
					<Button onPress={() => navigate('/profile')}>前往绑定</Button>
				}
				className="py-20"
			/>
		</>
	);
}