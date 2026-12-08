import { Skeleton } from '@heroui/react';

/**
 * 首次加载时的骨架。问卷的皮肤要等接口返回才知道，所以这里只用主题 token
 * 的占位块，避免玻璃问卷先闪一帧亮色/深色外壳再切换。
 */
export default function SurveyLoading() {
	return (
		<div className="flex min-h-dvh flex-col bg-background">
			<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
				<div className="space-y-4">
					<Skeleton className="h-9 w-64 rounded-xl" />
					<Skeleton className="h-4 w-full max-w-md rounded-lg" />
					{[0, 1, 2].map(index => (
						<Skeleton key={index} className="h-32 rounded-2xl" />
					))}
				</div>
			</main>
		</div>
	);
}
