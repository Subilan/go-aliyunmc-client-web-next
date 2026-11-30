import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Chip, Skeleton } from '@heroui/react';
import { RefreshCwIcon, ServerIcon, WifiOffIcon } from 'lucide-react';
import EmptyState from '~/components/empty-state';
import Dialog from '~/components/dialog';
import type { ServerQuery } from '~/types/ServerQuery';
import { queryServer } from '~/utils/requests/server';

interface RunningStatusDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	online: boolean;
	playerCount: number;
}

function stripMinecraftFormatting(value: string) {
	return value.replace(/Â?§[0-9A-FK-OR]/gi, '').trim();
}

function InfoItem({ label, value }: { label: string; value: string | number }) {
	return (
		<div className="rounded-xl bg-surface-secondary px-3.5 py-3">
			<div className="text-[11px] uppercase tracking-wider text-muted">{label}</div>
			<div className="mt-1 break-all text-sm font-medium">{value || '—'}</div>
		</div>
	);
}

function QueryDetails({ query, playerCount }: { query: ServerQuery; playerCount: number }) {
	const hostname = stripMinecraftFormatting(query.hostname);

	return (
		<div className="space-y-4">
			<CardStatus
				hostname={hostname}
				playerCount={playerCount}
				maxPlayers={query.maxplayers}
			/>
			<div className="grid grid-cols-2 gap-2.5">
				<InfoItem label="游戏版本" value={query.version} />
				<InfoItem label="服务端平台" value={query.platform} />
				<InfoItem label="地图" value={query.map} />
				<InfoItem label="端口" value={query.hostport} />
			</div>
			{query.players.length > 0 && (
				<div>
					<div className="mb-2 text-xs font-medium text-muted">在线玩家</div>
					<div className="flex flex-wrap gap-1.5">
						{query.players.map(name => (
							<Chip key={name} size="sm">
								{name}
							</Chip>
						))}
					</div>
				</div>
			)}
		</div>
	);
}

function CardStatus(props: { hostname: string; playerCount: number; maxPlayers: number }) {
	return (
		<div className="overflow-hidden rounded-2xl border border-border bg-surface-secondary">
			<div className="flex items-start justify-between gap-4 p-4">
				<div className="min-w-0">
					<div className="flex items-center gap-2 text-sm font-medium text-success">
						<span className="size-2 rounded-full bg-success" />
						在线
					</div>
					<div className="mt-2 break-words text-lg font-semibold">
						{props.hostname || 'Seatide 服务器'}
					</div>
				</div>
				<div className="shrink-0 text-right">
					<div className="text-3xl font-semibold tabular-nums leading-none">
						{props.playerCount}
						<span className="text-lg font-normal text-muted">
							/{props.maxPlayers > 0 ? props.maxPlayers : '—'}
						</span>
					</div>
					<div className="mt-1 text-xs text-muted">在线玩家</div>
				</div>
			</div>
		</div>
	);
}

export default function RunningStatusDialog({
	open,
	onOpenChange,
	online,
	playerCount
}: RunningStatusDialogProps) {
	const [query, setQuery] = useState<ServerQuery | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const requestIdRef = useRef(0);

	const loadQuery = useCallback(async () => {
		if (!online) return;

		const requestId = ++requestIdRef.current;
		setLoading(true);
		setError(null);
		setQuery(null);

		try {
			const result = await queryServer();
			if (requestId !== requestIdRef.current) return;

			if (result.error !== null) {
				setError(result.error);
				return;
			}
			setQuery(result.data);
		} catch {
			if (requestId === requestIdRef.current) {
				setError('查询服务器状态失败，请稍后重试');
			}
		} finally {
			if (requestId === requestIdRef.current) {
				setLoading(false);
			}
		}
	}, [online]);

	useEffect(() => {
		if (open && online) {
			loadQuery();
		} else {
			requestIdRef.current++;
			setQuery(null);
			setError(null);
			setLoading(false);
		}

		return () => {
			requestIdRef.current++;
		};
	}, [open, online, loadQuery]);

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}
			title="服务器运行状态"
			size="md"
			footer={
				<>
					<Button
						variant="secondary"
						onPress={loadQuery}
						isDisabled={!online || loading}
						isPending={loading}
					>
						{!loading && <RefreshCwIcon className="size-4" />}
						重新查询
					</Button>
					<Button variant="tertiary" onPress={() => onOpenChange(false)}>
						关闭
					</Button>
				</>
			}
		>
			<div className="min-h-44">
				{!online ? (
					<EmptyState
						icon={WifiOffIcon}
						title="服务器已离线"
						description="运行状态仅在服务器在线时可用。"
						className="py-8"
					/>
				) : loading ? (
					<div className="space-y-3">
						<Skeleton className="h-24 rounded-2xl" />
						<div className="grid grid-cols-2 gap-2.5">
							<Skeleton className="h-16 rounded-xl" />
							<Skeleton className="h-16 rounded-xl" />
							<Skeleton className="h-16 rounded-xl" />
							<Skeleton className="h-16 rounded-xl" />
						</div>
					</div>
				) : error ? (
					<EmptyState
						icon={ServerIcon}
						title="无法获取运行状态"
						description={error}
						className="py-8"
					/>
				) : query ? (
					<QueryDetails query={query} playerCount={playerCount} />
				) : null}
			</div>
		</Dialog>
	);
}