/**
 * 全站页脚。玻璃皮肤只替换配色（深色画布上用白色系），
 * 内容与排布和其它页面保持一致。
 */
export default function Footer(props: { variant?: 'default' | 'glass' }) {
	const glass = props.variant === 'glass';

	return (
		<footer
			className={`py-6 ${
				glass
					? 'relative z-10 border-t border-white/10'
					: 'border-t border-border/60'
			}`}
		>
			<div
				className={`mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs sm:flex-row ${
					glass ? 'text-white/55' : 'text-muted'
				}`}
			>
				<span>© 2026 SEATiDE</span>
				<span>
					由{' '}
					<a
						href="https://github.com/Subilan/go-aliyunmc"
						target="_blank"
						rel="noreferrer"
						className={`font-medium underline underline-offset-4 ${
							glass
								? 'text-white/70 hover:text-white'
								: 'text-foreground hover:text-accent'
						}`}
					>
						go-aliyunmc
					</a>{' '}
					驱动
				</span>
			</div>
		</footer>
	);
}
