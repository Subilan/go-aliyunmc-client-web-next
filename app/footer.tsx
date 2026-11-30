export default function Footer() {
	return (
		<footer className="border-t border-border/60 py-6">
			<div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-muted sm:flex-row">
				<span>© 2026 Seatide · 玩家中心</span>
				<span>
					由{' '}
					<a
						href="https://github.com/Subilan/go-aliyunmc"
						target="_blank"
						rel="noreferrer"
						className="font-medium text-foreground underline underline-offset-4 hover:text-accent"
					>
						go-aliyunmc
					</a>{' '}
					驱动
				</span>
			</div>
		</footer>
	);
}