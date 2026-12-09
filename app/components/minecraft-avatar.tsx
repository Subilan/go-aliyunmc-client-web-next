import { Avatar, type AvatarProps } from '@heroui/react';
import type { ReactNode } from 'react';
import { useCachedMinecraftAvatar } from '~/hooks/useCachedMinecraftAvatar';

export interface MinecraftAvatarProps extends Omit<AvatarProps, 'children'> {
	/** Minecraft UUID 或游戏名；省略时只显示 fallback。 */
	player?: string | null;
	alt?: string;
	fallback: ReactNode;
	fallbackClassName?: string;
}

/** 带持久缓存与占位回退的 Minecraft 玩家头像。 */
export default function MinecraftAvatar({
	player,
	alt,
	fallback,
	fallbackClassName,
	...props
}: MinecraftAvatarProps) {
	const src = useCachedMinecraftAvatar(player);

	return (
		<Avatar {...props}>
			{src && <Avatar.Image alt={alt ?? ''} src={src} />}
			<Avatar.Fallback className={fallbackClassName}>{fallback}</Avatar.Fallback>
		</Avatar>
	);
}
