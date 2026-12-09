import { Fragment, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { MetaArgs } from 'react-router';
import {
	Avatar,
	Button,
	Card,
	Chip,
	Input,
	ListBox,
	Select
} from '@heroui/react';
import {
	MessageCircleIcon,
	SendIcon,
	SettingsIcon,
	Trash2Icon,
	WifiOffIcon
} from 'lucide-react';
import { MessageText } from 'pixelarticons/react/MessageText.js';
import PageHeader from '~/components/page-header';
import BindAccountEmptyState from '~/components/bind-account-empty-state';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';
import PreferenceSwitch from '~/components/preference-switch';
import EmptyState from '~/components/empty-state';
import { UserContext } from '~/contexts/user';
import getChatToken from '~/utils/requests/chat-token';
import {
	clearChatHistory,
	getChatHistoryStats,
	loadChatHistory,
	loadChatPlayerName,
	loadChatSettings,
	saveChatHistory,
	saveChatPlayerName,
	saveChatSettings,
	type ChatAlignment,
	type ChatHistoryStats,
	type ChatMessage,
	type ChatSettings
} from '~/utils/chat-storage';

const WS_HOST = 'play.seatide.net';
const WS_PORT = '33795';

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export function meta({}: MetaArgs) {
	return [
		{ title: '聊天 - Seatide 玩家中心' },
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

function formatBytes(bytes: number) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function MessageBubble({
	msg,
	selfName,
	selfAlign
}: {
	msg: ChatMessage;
	selfName: string;
	selfAlign: ChatAlignment;
}) {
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
	const reverse = isSelf && selfAlign === 'right';

	return (
		<div className={`flex items-end gap-2 ${reverse ? 'flex-row-reverse' : ''}`}>
			<Avatar size="sm" className="shrink-0">
				<Avatar.Image
					alt={msg.player}
					src={`https://minotar.net/helm/${encodeURIComponent(msg.player)}/48.png`}
				/>
				<Avatar.Fallback className="text-[10px]">
					{msg.player.slice(0, 2).toUpperCase()}
				</Avatar.Fallback>
			</Avatar>
			<div
				className={`max-w-[78%] ${reverse ? 'items-end' : 'items-start'} flex flex-col gap-1`}
			>
				<div
					className={`flex items-center gap-1.5 text-[11px] text-muted ${
						reverse ? 'flex-row-reverse' : ''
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
							? 'bg-accent text-accent-foreground'
							: 'bg-surface-secondary text-foreground'
					} ${reverse ? 'rounded-br-md' : 'rounded-bl-md'}`}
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
	const [playername, setPlayername] = useState(loadChatPlayerName);
	const [text, setText] = useState('');
	const [status, setStatus] = useState<ConnectionStatus>('connecting');
	const [messages, setMessages] = useState<ChatMessage[]>(loadChatHistory);
	// 页面打开时载入的本地记录条数，用于在其底部插入历史记录分隔线
	const [historyCount, setHistoryCount] = useState(() => messages.length);
	const [settings, setSettings] = useState<ChatSettings>(loadChatSettings);
	const [historyStats, setHistoryStats] = useState<ChatHistoryStats>(getChatHistoryStats);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [confirmClear, setConfirmClear] = useState(false);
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
		saveChatPlayerName(data.playername);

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

	useEffect(() => {
		if (!settings.persist) return;
		saveChatHistory(messages);
		setHistoryStats(getChatHistoryStats());
	}, [messages, settings.persist]);

	useEffect(() => {
		if (settingsOpen) setHistoryStats(getChatHistoryStats());
	}, [settingsOpen]);

	function updateSettings(patch: Partial<ChatSettings>) {
		setSettings(prev => {
			const next = { ...prev, ...patch };
			saveChatSettings(next);
			return next;
		});
	}

	function removeLocalHistory() {
		clearChatHistory();
		setMessages([]);
		setHistoryCount(0);
		setHistoryStats(getChatHistoryStats());
		setConfirmClear(false);
	}

	function sendMessage() {
		const value = text.trim();
		if (!value || !uuid) return;

		const msg: ChatMessage = {
			type: 'chat',
			source: 'web',
			player: playername,
			content: value,
			timestamp: Math.floor(Date.now() / 1000)
		};

		if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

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
				icon={<MessageText shapeRendering="crispEdges" />}
				title="聊天"
				info={<ChatInfo />}
				actions={
					uuid ? (
						<>
							{!connected && (
								<LoadingButton
									size="sm"
									variant="tertiary"
									onPress={connect}
									isDisabled={connecting}
									isPending={connecting}
								>
									重连
								</LoadingButton>
							)}
							<Button
								isIconOnly
								size="sm"
								variant="ghost"
								aria-label="聊天设置"
								onPress={() => setSettingsOpen(true)}
							>
								<SettingsIcon className="size-4" />
							</Button>
						</>
					) : undefined
				}
			/>

			{!uuid ? (
				<BindAccountEmptyState />
			) : (
				<Card className="flex h-[min(68dvh,720px)] min-h-[420px] flex-col overflow-hidden p-0">
					<Card.Content className="flex min-h-0 flex-1 flex-col p-0">
						<div ref={logRef} className="flex-1 overflow-y-auto px-4 py-4">
							{status === 'disconnected' && messages.length === 0 ? (
								<EmptyState
									icon={WifiOffIcon}
									title="连接已断开"
									description="请检查网络后重新连接。"
									action={
										<LoadingButton
											size="sm"
											variant="secondary"
											onPress={connect}
											isPending={connecting}
										>
											重新连接
										</LoadingButton>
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
										<Fragment key={`${msg.timestamp}-${msg.player}-${i}`}>
											<MessageBubble
												msg={msg}
												selfName={playername}
												selfAlign={settings.alignment}
											/>
											{i === historyCount - 1 && historyCount > 0 && (
												<div className="flex items-center gap-3 py-1">
													<div className="h-px flex-1 bg-separator" />
													<span className="shrink-0 text-[11px] text-muted">
														以上为过往聊天记录
													</span>
													<div className="h-px flex-1 bg-separator" />
												</div>
											)}
										</Fragment>
									))}
								</div>
							)}
						</div>

						{connected ? (
							<div className="flex items-center gap-2 p-3">
								<Input
									ref={inputRef}
									aria-label="聊天消息"
									placeholder="输入消息，按 Enter 发送"
									value={text}
									onChange={e => setText(e.target.value)}
									onKeyDown={e => {
										if (e.key === 'Enter' && !e.shiftKey) {
											e.preventDefault();
											sendMessage();
										}
									}}
									className="flex-1"
								/>
								<Button
									isIconOnly
									aria-label="发送"
									onPress={sendMessage}
									isDisabled={!text.trim()}
								>
									<SendIcon className="size-4" />
								</Button>
							</div>
						) : (
							<div className="relative flex h-16 shrink-0 items-center justify-center overflow-hidden">
								<div
									aria-hidden="true"
									className="absolute inset-0 bg-gradient-to-t from-surface-secondary via-surface-secondary/50 to-transparent"
								/>
								<span className="relative text-xs font-medium text-muted">
									{connecting ? '正在连接服务器…' : '未连接服务器'}
								</span>
							</div>
						)}
					</Card.Content>
				</Card>
			)}

			<Dialog
				open={settingsOpen}
				onOpenChange={open => {
					setSettingsOpen(open);
					if (!open) setConfirmClear(false);
				}}
				title="聊天设置"
				footer={
					<Button variant="tertiary" onPress={() => setSettingsOpen(false)}>
						完成
					</Button>
				}
			>
				<div className="flex flex-col divide-y divide-separator">
					<div className="pb-4">
						<PreferenceSwitch
							title="持久存储聊天记录"
							description="开启后，聊天记录会保存在当前浏览器，重新打开页面也能回看。"
							selected={settings.persist}
							onChange={value => updateSettings({ persist: value })}
						/>
					</div>

					<div
						className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
							settings.persist ? 'py-4' : 'pt-4'
						}`}
					>
						<div className="min-w-0">
							<div className="text-sm font-medium">我的消息对齐方式</div>
							<p className="mt-0.5 text-xs leading-relaxed text-muted">
								决定你在聊天中发送的消息显示在左侧还是右侧。
							</p>
						</div>
						<Select
							aria-label="我的消息对齐方式"
							selectedKey={settings.alignment}
							onSelectionChange={key =>
								updateSettings({ alignment: key as ChatAlignment })
							}
							className="w-full shrink-0 sm:w-40"
						>
							<Select.Trigger>
								<Select.Value />
								<Select.Indicator />
							</Select.Trigger>
							<Select.Popover>
								<ListBox>
									<ListBox.Item id="left" textValue="靠左">
										靠左
										<ListBox.ItemIndicator />
									</ListBox.Item>
									<ListBox.Item id="right" textValue="靠右">
										靠右
										<ListBox.ItemIndicator />
									</ListBox.Item>
								</ListBox>
							</Select.Popover>
						</Select>
					</div>

					{settings.persist && (
						<div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
							<div className="min-w-0">
								<div className="text-sm font-medium">本地存储</div>
								<p className="mt-0.5 text-xs leading-relaxed text-muted">
									{historyStats.count > 0
										? `已保存 ${historyStats.count} 条消息，占用 ${formatBytes(historyStats.bytes)}。`
										: '当前没有保存的聊天记录。'}
								</p>
							</div>
							<Button
								variant={confirmClear ? 'danger' : 'danger-soft'}
								className="shrink-0"
								isDisabled={historyStats.count === 0}
								onPress={() => {
									if (confirmClear) removeLocalHistory();
									else setConfirmClear(true);
								}}
							>
								<Trash2Icon className="size-4" />
								{confirmClear ? '确认清空？' : '清空'}
							</Button>
						</div>
					)}
				</div>
			</Dialog>
		</>
	);
}
