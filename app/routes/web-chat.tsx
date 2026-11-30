import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { MetaArgs } from 'react-router';
import { Avatar, Button, Card, Chip, Input } from '@heroui/react';
import {
	MessageCircleIcon,
	SendIcon,
	TriangleAlertIcon,
	WifiOffIcon
} from 'lucide-react';
import { MessageText } from 'pixelarticons/react/MessageText.js';
import PageHeader from '~/components/page-header';
import EmptyState, { LoadingEmptyState } from '~/components/empty-state';
import { UserContext } from '~/contexts/user';
import getChatToken from '~/utils/requests/chat-token';

const WS_HOST = 'play.seatide.net';
const WS_PORT = '33795';

interface ChatMessage {
	type: string;
	source: string;
	player: string;
	content: string;
	timestamp: number;
}

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export function meta({}: MetaArgs) {
	return [
		{ title: '聊天室 - Seatide' },
		{ name: 'description', content: '在网页端与服务器内的玩家实时聊天。' }
	];
}

function ChatInfo() {
	return (
		<>
			<p>
				Web 聊天室让你无需进入游戏，也能和服务器里的伙伴保持联系。你发送的消息会以绑定的
				游戏名显示，游戏内玩家的消息也会实时出现在这里。
			</p>
			<p>消息在传输过程中均经过 TLS 加密。使用此功能需要先绑定白名单。</p>
		</>
	);
}

function formatTime(ts: number) {
	if (!ts) return '';
	return new Date(ts * 1000).toLocaleTimeString([], {
		hour: '2-digit',
		minute: '2-digit'
	});
}

function MessageBubble({ msg, selfName }: { msg: ChatMessage; selfName: string }) {
	const time = formatTime(msg.timestamp);

	if (msg.type === 'error') {
		return (
			<div className="flex justify-center">
				<Chip size="sm" color="danger" variant="soft">
					{msg.content}
				</Chip>
			</div>
		);
	}

	if (msg.source === 'system') {
		return (
			<div className="flex justify-center">
				<span className="rounded-full bg-surface-secondary px-3 py-1 text-xs text-muted">
					{msg.content}
				</span>
			</div>
		);
	}

	const isWeb = msg.source === 'web';
	const isSelf = isWeb && !!selfName && msg.player === selfName;

	return (
		<div className={`flex items-end gap-2 ${isSelf ? 'flex-row-reverse' : ''}`}>
			<Avatar size="sm" className="shrink-0">
				<Avatar.Image
					alt={msg.player}
					src={`https://minotar.net/helm/${encodeURIComponent(msg.player)}/48.png`}
				/>
				<Avatar.Fallback className="text-[10px]">
					{msg.player.slice(0, 2).toUpperCase()}
				</Avatar.Fallback>
			</Avatar>
			<div className={`max-w-[78%] ${isSelf ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
				<div
					className={`flex items-center gap-1.5 text-[11px] text-muted ${
						isSelf ? 'flex-row-reverse' : ''
					}`}
				>
					<span className="font-medium text-foreground">{msg.player}</span>
					<Chip
						size="sm"
						variant="soft"
						color={isWeb ? 'accent' : 'warning'}
						className="h-4 px-1.5 text-[10px]"
					>
						{isWeb ? 'Web' : 'MC'}
					</Chip>
					{time && <span>{time}</span>}
				</div>
				<div
					className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
						isSelf
							? 'rounded-br-md bg-accent text-accent-foreground'
							: 'rounded-bl-md bg-surface-secondary text-foreground'
					}`}
				>
					{msg.content}
				</div>
			</div>
		</div>
	);
}

export default function WebChat() {
	const user = useContext(UserContext);
	const navigate = useNavigate();
	const uuid = user?.whitelist_uuid;
	const [playername, setPlayername] = useState('');
	const [text, setText] = useState('');
	const [status, setStatus] = useState<ConnectionStatus>('connecting');
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const wsRef = useRef<WebSocket | null>(null);
	const logRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	const scrollToBottom = useCallback(() => {
		requestAnimationFrame(() => {
			logRef.current?.scrollTo({
				top: logRef.current.scrollHeight,
				behavior: 'smooth'
			});
		});
	}, []);

	const connect = useCallback(async () => {
		if (!uuid) return;
		setStatus('connecting');

		const { data, error } = await getChatToken();
		if (error || !data?.token) {
			setStatus('disconnected');
			return;
		}

		setPlayername(data.playername);

		const ws = new WebSocket(`wss://${WS_HOST}:${WS_PORT}/?token=${data.token}`);
		wsRef.current = ws;

		ws.onopen = () => {
			if (wsRef.current === ws) setStatus('connected');
		};

		ws.onmessage = event => {
			try {
				const msg: ChatMessage = JSON.parse(event.data);
				setMessages(prev => [...prev, msg]);
				scrollToBottom();
			} catch {
				// ignore unparseable messages
			}
		};

		ws.onclose = () => {
			if (wsRef.current === ws) setStatus('disconnected');
		};

		ws.onerror = () => {
			if (wsRef.current === ws) setStatus('disconnected');
		};
	}, [uuid, scrollToBottom]);

	const disconnect = useCallback(() => {
		const ws = wsRef.current;
		wsRef.current = null;
		if (ws) {
			ws.onopen = null;
			ws.onclose = null;
			ws.onerror = null;
			ws.onmessage = null;
			if (ws.readyState === WebSocket.OPEN) ws.close();
			else if (ws.readyState === WebSocket.CONNECTING) ws.onopen = () => ws.close();
		}
		setStatus('disconnected');
	}, []);

	useEffect(() => {
		if (!uuid) {
			setStatus('disconnected');
			return;
		}

		connect();

		const handleVisibility = () => {
			if (document.hidden) disconnect();
			else connect();
		};

		document.addEventListener('visibilitychange', handleVisibility);
		return () => {
			document.removeEventListener('visibilitychange', handleVisibility);
			disconnect();
		};
	}, [uuid, connect, disconnect]);

	useEffect(() => {
		scrollToBottom();
	}, [messages.length, scrollToBottom]);

	function sendMessage() {
		const value = text.trim();
		if (!value || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !uuid) return;

		const msg: ChatMessage = {
			type: 'chat',
			source: 'web',
			player: playername,
			content: value,
			timestamp: Math.floor(Date.now() / 1000)
		};

		wsRef.current.send(JSON.stringify({ player: uuid, content: value }));
		setMessages(prev => [...prev, msg]);
		setText('');
		inputRef.current?.focus();
		scrollToBottom();
	}

	const connected = status === 'connected';
	const connecting = status === 'connecting';

	return (
		<>
			<PageHeader
				icon={<MessageText className="size-6" shapeRendering="crispEdges" />}
				title="聊天室"
				description="和服务器里的伙伴保持联系。"
				info={<ChatInfo />}
			/>

			{!uuid ? (
				<EmptyState
					icon={TriangleAlertIcon}
					iconClassName="text-warning bg-warning-soft"
					title="需要绑定游戏账号"
					description="绑定白名单后，才能使用 Web 聊天室。"
					action={<Button onPress={() => navigate('/profile')}>立即绑定</Button>}
					className="py-20"
				/>
			) : (
				<Card className="flex h-[min(68dvh,720px)] min-h-[420px] flex-col overflow-hidden">
					<Card.Header className="flex-row items-center justify-between gap-3 border-b border-separator px-4 py-3">
						<div className="flex items-center gap-2">
							<MessageCircleIcon className="size-4 text-accent" />
							<span className="text-sm font-semibold">服务器聊天</span>
						</div>
						<div className="flex items-center gap-2">
							<Chip
								size="sm"
								variant="soft"
								color={connected ? 'success' : connecting ? 'warning' : 'danger'}
							>
								{connected ? '已连接' : connecting ? '连接中' : '未连接'}
							</Chip>
							{!connected && !connecting && (
								<Button size="sm" variant="tertiary" onPress={connect}>
									重新连接
								</Button>
							)}
						</div>
					</Card.Header>

					<Card.Content className="flex min-h-0 flex-1 flex-col p-0">
						<div ref={logRef} className="flex-1 overflow-y-auto px-4 py-4">
							{connecting && messages.length === 0 ? (
								<LoadingEmptyState
									description="正在连接服务器…"
									className="h-full py-0"
								/>
							) : status === 'disconnected' && messages.length === 0 ? (
								<EmptyState
									icon={WifiOffIcon}
									title="连接已断开"
									description="请检查网络后重新连接。"
									action={
										<Button size="sm" variant="secondary" onPress={connect}>
											重新连接
										</Button>
									}
									className="h-full border-0 bg-transparent py-0"
								/>
							) : messages.length === 0 ? (
								<EmptyState
									icon={MessageCircleIcon}
									title="还没有消息"
									description="发一条消息，和服务器里的伙伴打个招呼吧。"
									className="h-full border-0 bg-transparent py-0"
								/>
							) : (
								<div className="space-y-4">
									{messages.map((msg, i) => (
										<MessageBubble
											key={`${msg.timestamp}-${msg.player}-${i}`}
											msg={msg}
											selfName={playername}
										/>
									))}
								</div>
							)}
						</div>

						<div className="flex items-center gap-2 border-t border-separator p-3">
							<Input
								ref={inputRef}
								aria-label="聊天消息"
								placeholder={
									connected
										? '输入消息，按 Enter 发送'
										: connecting
											? '正在连接服务器…'
											: '未连接服务器'
								}
								value={text}
								onChange={e => setText(e.target.value)}
								onKeyDown={e => {
									if (e.key === 'Enter' && !e.shiftKey) {
										e.preventDefault();
										sendMessage();
									}
								}}
								disabled={!connected}
								className="flex-1"
							/>
							<Button
								isIconOnly
								aria-label="发送"
								onPress={sendMessage}
								isDisabled={!connected || !text.trim()}
							>
								<SendIcon className="size-4" />
							</Button>
						</div>
					</Card.Content>
				</Card>
			)}
		</>
	);
}