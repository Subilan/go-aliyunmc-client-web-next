import { useEffect, useState } from 'react';
import {
	buildMinecraftAvatarUrl,
	fetchMinecraftAvatar,
	isMinecraftAvatarCacheFresh,
	readCachedMinecraftAvatar
} from '~/utils/minecraft-avatar';

interface AvatarState {
	url: string | null;
	src: string | null;
}

/**
 * Minecraft 头像缓存：缓存命中时同步展示，过期时保留旧图并在后台刷新。
 * 首次加载失败则暂时回退到原始 URL，让浏览器仍有机会直接展示图片。
 */
export function useCachedMinecraftAvatar(player: string | null | undefined): string | null {
	const url = buildMinecraftAvatarUrl(player);
	const [avatar, setAvatar] = useState<AvatarState>(() => ({
		url,
		src: readCachedMinecraftAvatar(url)?.dataUrl ?? null
	}));

	useEffect(() => {
		let active = true;
		const cached = readCachedMinecraftAvatar(url);

		setAvatar({ url, src: cached?.dataUrl ?? null });

		if (!url || (cached && isMinecraftAvatarCacheFresh(cached))) return;

		fetchMinecraftAvatar(url)
			.then(dataUrl => {
				if (active) setAvatar({ url, src: dataUrl });
			})
			.catch(() => {
				if (active && !cached) setAvatar({ url, src: url });
			});

		return () => {
			active = false;
		};
	}, [url]);

	return avatar.url === url ? avatar.src : null;
}
