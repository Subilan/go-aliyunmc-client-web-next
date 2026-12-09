import { useContext } from 'react';
import { UserContext } from '~/contexts/user';
import { SurveySessionContext } from '~/components/survey/survey-navbar';

/**
 * 公开问卷的身份横幅：明确本次填写会以游客还是当前登录用户记录。
 * 身份查询完成前不渲染，避免登录用户先看到一帧“游客”。
 */
export default function SurveyIdentityBanner(props: { tone?: 'glass' }) {
	const user = useContext(UserContext);
	const { identityReady } = useContext(SurveySessionContext);

	if (!identityReady) return null;

	const identity = user?.username ?? '游客';
	const glass = props.tone === 'glass';

	return (
		<div
			role="status"
			className={`relative z-10 border-b ${
				glass
					? 'border-white/10 bg-white/[0.08] text-[#edf1f5] backdrop-blur-xl'
					: 'border-border/70 bg-surface/65 text-accent-soft-foreground backdrop-blur-xl'
			}`}
		>
			<div className="mx-auto w-full max-w-6xl px-4 py-3 text-center text-lg font-medium">
				当前填写身份：{identity}
			</div>
		</div>
	);
}
