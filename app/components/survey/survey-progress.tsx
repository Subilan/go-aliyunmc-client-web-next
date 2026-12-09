/** 完成进度：吸附在 navbar 底边的细条，宽度随作答增减动画；0% 时淡出不可见。 */
export default function SurveyProgress(props: {
	answered: number;
	total: number;
	tone?: 'glass' | 'heroui';
}) {
	const percent =
		props.total === 0 ? 0 : Math.round((props.answered / props.total) * 100);
	const visible = percent > 0;
	const glass = props.tone === 'glass';

	return (
		<div
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={percent}
			aria-hidden={!visible}
			className={`pointer-events-none h-[2.5px] w-full transition-opacity duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
				glass ? 'bg-white/10' : 'bg-border/70'
			} ${visible ? 'opacity-100' : 'opacity-0'}`}
		>
			<div
				className={`h-full transition-[width] duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
					glass ? 'bg-[#e8a12a]' : 'bg-[var(--accent)]'
				}`}
				style={{ width: `${percent}%` }}
			/>
		</div>
	);
}
