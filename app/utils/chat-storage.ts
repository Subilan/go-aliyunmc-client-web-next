/**
 * Client-only chat preferences and optional local chat history.
 *
 * Everything here lives in `localStorage`; nothing is sent to the server.
 * All access is wrapped in try/catch because storage can be unavailable in
 * private windows or when the user blocked site data.
 */

export interface ChatMessage {
	type: string;
	source: string;
	player: string;
	content: string;
	timestamp: number;
}

export type ChatAlignment = 'left' | 'right';

export interface ChatSettings {
	/** Keep chat history in this browser for later review. */
	persist: boolean;
	/** Where the current user's own messages are aligned. */
	alignment: ChatAlignment;
}

export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
	persist: false,
	alignment: 'left'
};

const SETTINGS_KEY = 'seatide-chat-settings';
const HISTORY_KEY = 'seatide-chat-history';
const PLAYERNAME_KEY = 'seatide-chat-player';
const MESSAGE_LIMIT = 1000;

function readStorage(key: string): string | null {
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
}

function writeStorage(key: string, value: string) {
	try {
		window.localStorage.setItem(key, value);
	} catch {
		// Quota or privacy errors: history is a convenience, never required.
	}
}

function removeStorage(key: string) {
	try {
		window.localStorage.removeItem(key);
	} catch {
		// Ignore.
	}
}

export function loadChatSettings(): ChatSettings {
	const raw = readStorage(SETTINGS_KEY);
	if (!raw) return DEFAULT_CHAT_SETTINGS;
	try {
		const parsed = JSON.parse(raw) as Partial<ChatSettings>;
		return {
			persist: parsed.persist === true,
			alignment: parsed.alignment === 'right' ? 'right' : 'left'
		};
	} catch {
		return DEFAULT_CHAT_SETTINGS;
	}
}

export function saveChatSettings(settings: ChatSettings) {
	writeStorage(SETTINGS_KEY, JSON.stringify(settings));
}

/** Remember the last known in-game name so persisted history can still be attributed. */
export function loadChatPlayerName(): string {
	return readStorage(PLAYERNAME_KEY) ?? '';
}

export function saveChatPlayerName(playername: string) {
	if (playername) writeStorage(PLAYERNAME_KEY, playername);
}

function isChatMessage(value: unknown): value is ChatMessage {
	if (!value || typeof value !== 'object') return false;
	const msg = value as Record<string, unknown>;
	return (
		typeof msg.type === 'string' &&
		typeof msg.source === 'string' &&
		typeof msg.player === 'string' &&
		typeof msg.content === 'string' &&
		typeof msg.timestamp === 'number'
	);
}

export function loadChatHistory(): ChatMessage[] {
	const raw = readStorage(HISTORY_KEY);
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed.filter(isChatMessage) : [];
	} catch {
		return [];
	}
}

export function saveChatHistory(messages: ChatMessage[]) {
	writeStorage(HISTORY_KEY, JSON.stringify(messages.slice(-MESSAGE_LIMIT)));
}

export function clearChatHistory() {
	removeStorage(HISTORY_KEY);
}

export interface ChatHistoryStats {
	count: number;
	bytes: number;
}

export function getChatHistoryStats(): ChatHistoryStats {
	const raw = readStorage(HISTORY_KEY);
	if (!raw) return { count: 0, bytes: 0 };
	let count = 0;
	try {
		const parsed = JSON.parse(raw);
		if (Array.isArray(parsed)) count = parsed.filter(isChatMessage).length;
	} catch {
		// Fall through with a byte count only.
	}
	return { count, bytes: new TextEncoder().encode(raw).length };
}