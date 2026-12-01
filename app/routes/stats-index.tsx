import { useContext, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Analytics } from 'pixelarticons/react/Analytics.js';
import { UserContext } from '~/contexts/user';
import PageHeader from '~/components/page-header';
import { LoadingEmptyState } from '~/components/empty-state';
import BindAccountEmptyState from '~/components/bind-account-empty-state';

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
				icon={<Analytics shapeRendering="crispEdges" />}
				title="统计"
			/>
			<BindAccountEmptyState />
		</>
	);
}