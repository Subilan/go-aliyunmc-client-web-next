import { useCallback, useEffect, useState } from 'react';
import type { MetaArgs } from 'react-router';
import { Button, Card, Chip, Skeleton } from '@heroui/react';
import { toast } from '~/utils/toast';
import { HeartIcon, RefreshCwIcon } from 'lucide-react';
import { Megaphone } from 'pixelarticons/react/Megaphone.js';
import PageHeader from '~/components/page-header';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';
import { Req } from '~/utils/requests/Req';
import {
	categoryText,
	type ChangelogItem
} from '~/utils/requests/changelog';
import { Times } from '~/utils/times';

export function meta({}: MetaArgs) {
	return [
		{ title: '更新日志 - Seatide 玩家中心' },
		{ name: 'description', content: '查看 Seatide 玩家中心与服务器的最新更新记录。' }
	];
}

const PAGE_SIZE = 20;

function groupByMonth(items: ChangelogItem[]) {
	const map = new Map<string, ChangelogItem[]>();
	for (const item of items) {
		const key = Times.formatDate(item.created_at, 'YYYY 年 M 月');
		const group = map.get(key);
		if (group) group.push(item);
		else map.set(key, [item]);
	}
	return map;
}

/** 轻量正文渲染：支持标题、无序列表与段落，足以覆盖更新日志的常见写法。 */
function ChangelogBody({ body }: { body: string }) {
	const blocks: React.ReactNode[] = [];
	const lines = body.split(/\r?\n/);
	let paragraph: string[] = [];
	let list: string[] = [];

	const flushParagraph = () => {
		if (paragraph.length === 0) return;
		blocks.push(
			<p key={blocks.length} className="whitespace-pre-wrap">
				{paragraph.join('\n')}
			</p>
		);
		paragraph = [];
	};

	const flushList = () => {
		if (list.length === 0) return;
		blocks.push(
			<ul key={blocks.length} className="list-disc space-y-1 ps-5">
				{list.map((item, i) => (
					<li key={i}>{item}</li>
				))}
			</ul>
		);
		list = [];
	};

	for (const line of lines) {
		const trimmed = line.trim();
		const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
		const bullet = /^[-*]\s+(.*)$/.exec(trimmed);

		if (heading) {
			flushParagraph();
			flushList();
			const level = heading[1].length;
			const className =
				level <= 2
					? 'text-base font-semibold text-foreground'
					: 'text-sm font-semibold text-foreground';
			blocks.push(
				<p key={blocks.length} className={className}>
					{heading[2]}
				</p>
			);
		} else if (bullet) {
			flushParagraph();
			list.push(bullet[1]);
		} else if (trimmed === '') {
			flushParagraph();
			flushList();
		} else {
			flushList();
			paragraph.push(line);
		}
	}

	flushParagraph();
	flushList();

	return <div className="space-y-3 text-sm leading-relaxed text-muted">{blocks}</div>;
}

function CategoryChip({ category }: { category: ChangelogItem['category'] }) {
	return (
		<Chip size="sm" variant="soft" color={category === 'platform' ? 'accent' : 'default'}>
			{categoryText(category)}
		</Chip>
	);
}

export default function Updates() {
	const [items, setItems] = useState<ChangelogItem[]>([]);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(1);
	const [loading, setLoading] = useState(true);
	const [loadingMore, setLoadingMore] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [selected, setSelected] = useState<ChangelogItem | null>(null);

	const fetchPage = useCallback(async (p: number) => {
		const isFirst = p === 1;
		if (isFirst) setLoading(true);
		else setLoadingMore(true);

		const { data, error: err } = await Req.getChangelogs({
			page: p,
			pageSize: PAGE_SIZE,
			sortBy: 'desc'
		});

		if (data) {
			const incoming = data.items ?? [];
			setItems(prev => (isFirst ? incoming : [...prev, ...incoming]));
			setTotal(data.total);
			setPage(p);
			setError(null);
		} else if (isFirst) {
			setError(err ?? '加载失败');
		} else {
			toast.danger(err ?? '加载失败');
		}

		setLoading(false);
		setLoadingMore(false);
	}, []);

	useEffect(() => {
		fetchPage(1);
	}, [fetchPage]);

	useEffect(() => {
		if (!selected) return;
		const updated = items.find(item => item.id === selected.id);
		if (updated) setSelected(updated);
	}, [items, selected?.id]);

	const handleLike = async (id: number) => {
		setItems(prev =>
			prev.map(item =>
				item.id === id
					? {
							...item,
							liked: !item.liked,
							like_count: item.liked ? item.like_count - 1 : item.like_count + 1
						}
					: item
			)
		);

		const { data } = await Req.toggleLike(id);
		if (data) {
			setItems(prev =>
				prev.map(item =>
					item.id === id
						? { ...item, liked: data.liked, like_count: data.like_count }
						: item
				)
			);
		}
	};

	const grouped = groupByMonth(items);
	const hasMore = items.length < total;

	return (
		<>
			<PageHeader
				icon={<Megaphone shapeRendering="crispEdges" />}
				title="更新日志"
				info={
					<>
						<p>这里记录了 Seatide 玩家中心与服务器的更新内容，点击任意条目查看完整说明。</p>
						<p>喜欢某次更新，可以点个赞告诉我们。</p>
					</>
				}
				actions={
					<LoadingButton
						variant="secondary"
						onPress={() => fetchPage(1)}
						leadingIcon={<RefreshCwIcon className="size-4" />}
						isDisabled={loading}
						isPending={loading}
					>
						刷新
					</LoadingButton>
				}
			/>

			{loading ? (
				<div className="space-y-6">
					{[0, 1].map(group => (
						<div key={group} className="space-y-3">
							<Skeleton className="h-6 w-28 rounded-lg" />
							{Array.from({ length: 2 }).map((_, i) => (
								<Skeleton key={i} className="h-28 rounded-2xl" />
							))}
						</div>
					))}
				</div>
			) : error ? (
				<EmptyState
					description={error}
					action={
						<Button variant="secondary" onPress={() => fetchPage(1)}>
							重试
						</Button>
					}
				/>
			) : grouped.size === 0 ? (
				<EmptyState
					icon={Megaphone}
					title="暂无更新日志"
					description="新的更新内容会第一时间出现在这里。"
				/>
			) : (
				<div className="space-y-8">
					{[...grouped.entries()].map(([month, updates]) => (
						<section key={month} className="space-y-3">
							<h2 className="text-lg font-semibold tracking-tight">{month}</h2>
							<div className="space-y-3">
								{updates.map(update => (
									<Card
										key={update.id}
										className="card-interactive cursor-pointer border border-border/70 bg-surface"
									>
										<Card.Content
											className="p-2"
											onClick={() => setSelected(update)}
										>
											<div className="flex items-start justify-between gap-3">
												<h3 className="min-w-0 text-base font-semibold leading-snug">
													{update.title}
												</h3>
												<CategoryChip category={update.category} />
											</div>
											<p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">
												{update.body}
											</p>
											<div className="mt-3 flex items-center justify-between">
												<span className="text-xs text-muted">
													{Times.formatDate(update.created_at, 'M 月 D 日')}
												</span>
												<span onClick={event => event.stopPropagation()}>
													<Button
														size="sm"
														variant="ghost"
														aria-label={update.liked ? '取消点赞' : '点赞'}
														className={
															update.liked ? 'text-accent' : 'text-muted'
														}
														onPress={() => handleLike(update.id)}
													>
														<HeartIcon
															className="size-4"
															fill={update.liked ? 'currentColor' : 'none'}
														/>
														{update.like_count}
													</Button>
												</span>
											</div>
										</Card.Content>
									</Card>
								))}
							</div>
						</section>
					))}

					{hasMore && (
						<div className="flex justify-center">
							<LoadingButton
								variant="secondary"
								onPress={() => fetchPage(page + 1)}
								isPending={loadingMore}
							>
								加载更多
							</LoadingButton>
						</div>
					)}
				</div>
			)}

			<Dialog
				open={selected !== null}
				onOpenChange={open => !open && setSelected(null)}
				title={selected?.title}
				description={
					selected && (
						<span className="flex items-center gap-2">
							<CategoryChip category={selected.category} />
							<span className="text-xs text-muted">
								{Times.formatDate(selected.created_at, 'YYYY 年 M 月 D 日')}
							</span>
						</span>
					)
				}
				size="lg"
				footer={
					selected && (
						<div className="flex w-full items-center justify-between gap-2">
							<Button
								size="sm"
								variant="ghost"
								aria-label={selected.liked ? '取消点赞' : '点赞'}
								className={selected.liked ? 'text-accent' : 'text-muted'}
								onPress={() => handleLike(selected.id)}
							>
								<HeartIcon
									className="size-4"
									fill={selected.liked ? 'currentColor' : 'none'}
								/>
								{selected.like_count}
							</Button>
							<Button variant="tertiary" onPress={() => setSelected(null)}>
								关闭
							</Button>
						</div>
					)
				}
			>
				{selected && <ChangelogBody body={selected.body} />}
			</Dialog>
		</>
	);
}
