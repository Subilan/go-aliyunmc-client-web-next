const AVATAR_ORIGIN = 'https://minotar.net';
const CACHE_PREFIX = 'seatide:minecraft-avatar:v1:';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 128;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CachedMinecraftAvatar {
	dataUrl: string;
	fetchedAt: number;
}

const memoryCache = new Map<string, CachedMinecraftAvatar>();
const pendingRequests = new Map<string, Promise<string>>();

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;

	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

function storageKey(url: string) {
	return `${CACHE_PREFIX}${url}`;
}

function parseCacheEntry(raw: string): CachedMinecraftAvatar | null {
	try {
		const parsed = JSON.parse(raw) as Partial<CachedMinecraftAvatar>;
		if (
			typeof parsed.dataUrl !== 'string' ||
			!parsed.dataUrl.startsWith('data:image/') ||
			typeof parsed.fetchedAt !== 'number' ||
			!Number.isFinite(parsed.fetchedAt)
		) {
			return null;
		}

		return { dataUrl: parsed.dataUrl, fetchedAt: parsed.fetchedAt };
	} catch {
		return null;
	}
}

function trimPersistentCache(storage: Storage, keepKey: string) {
	const entries: Array<{ key: string; fetchedAt: number }> = [];

	for (let i = 0; i < storage.length; i++) {
		const key = storage.key(i);
		if (!key?.startsWith(CACHE_PREFIX) || key === keepKey) continue;

		const entry = parseCacheEntry(storage.getItem(key) ?? '');
		entries.push({ key, fetchedAt: entry?.fetchedAt ?? 0 });
	}

	entries.sort((a, b) => a.fetchedAt - b.fetchedAt);
	while (entries.length >= MAX_CACHE_ENTRIES) {
		const oldest = entries.shift();
		if (oldest) storage.removeItem(oldest.key);
	}
}

function writeCache(url: string, entry: CachedMinecraftAvatar) {
	memoryCache.set(url, entry);

	const storage = getStorage();
	if (!storage) return;

	const key = storageKey(url);
	try {
		trimPersistentCache(storage, key);
		storage.setItem(key, JSON.stringify(entry));
	} catch {
		// 存储空间不足或浏览器禁用持久化时，保留内存缓存即可。
		try {
			for (let i = storage.length - 1; i >= 0; i--) {
				const existingKey = storage.key(i);
				if (existingKey?.startsWith(CACHE_PREFIX) && existingKey !== key) {
					storage.removeItem(existingKey);
				}
			}
			storage.setItem(key, JSON.stringify(entry));
		} catch {
			// 忽略持久化失败，头像仍可通过内存在本次会话中复用。
		}
	}
}

function blobToDataUrl(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error ?? new Error('头像数据读取失败'));
		reader.readAsDataURL(blob);
	});
}

/** 生成统一尺寸的头像地址；UUID 去掉连字符可直接命中 minotar，少一次重定向。 */
export function buildMinecraftAvatarUrl(player: string | null | undefined): string | null {
	const identifier = player?.trim();
	if (!identifier) return null;

	const normalized = UUID_PATTERN.test(identifier)
		? identifier.replaceAll('-', '')
		: identifier;
	return `${AVATAR_ORIGIN}/helm/${encodeURIComponent(normalized)}/96.png`;
}

/** 优先读取内存，其次读取 localStorage；过期条目仍会返回，供调用方先行展示。 */
export function readCachedMinecraftAvatar(
	url: string | null | undefined
): CachedMinecraftAvatar | null {
	if (!url) return null;

	const memoryEntry = memoryCache.get(url);
	if (memoryEntry) return memoryEntry;

	const storage = getStorage();
	if (!storage) return null;

	const key = storageKey(url);
	const raw = storage.getItem(key);
	if (!raw) return null;

	const entry = parseCacheEntry(raw);
	if (!entry) {
		storage.removeItem(key);
		return null;
	}

	memoryCache.set(url, entry);
	return entry;
}

export function isMinecraftAvatarCacheFresh(entry: CachedMinecraftAvatar): boolean {
	return Date.now() - entry.fetchedAt < CACHE_TTL_MS;
}

/** 拉取头像并写入内存与持久缓存；同一 URL 的并发请求会合并。 */
export function fetchMinecraftAvatar(url: string): Promise<string> {
	const pending = pendingRequests.get(url);
	if (pending) return pending;

	const request = (async () => {
		const response = await fetch(url, { credentials: 'omit' });
		if (!response.ok) throw new Error(`头像加载失败：${response.status}`);

		const blob = await response.blob();
		if (!blob.type.startsWith('image/')) throw new Error('头像响应不是图片');

		const dataUrl = await blobToDataUrl(blob);
		writeCache(url, { dataUrl, fetchedAt: Date.now() });
		return dataUrl;
	})().finally(() => pendingRequests.delete(url));

	pendingRequests.set(url, request);
	return request;
}
