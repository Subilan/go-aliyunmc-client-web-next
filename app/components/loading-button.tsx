import { Button, Spinner, type ButtonProps } from '@heroui/react';
import type { ReactNode } from 'react';

export interface LoadingButtonProps extends Omit<ButtonProps, 'children'> {
	children?: ReactNode;
	/** 加载中替换为 Spinner；普通状态下显示在文案前。 */
	leadingIcon?: ReactNode;
}

/** 在 HeroUI Button 上统一注入 pending 态的 Spinner。 */
export default function LoadingButton({
	children,
	leadingIcon,
	isPending,
	...props
}: LoadingButtonProps) {
	return (
		<Button {...props} isPending={isPending}>
			{({ isPending: pending }) => (
				<>
					{pending ? (
						<Spinner size="sm" color="current" aria-hidden="true" />
					) : (
						leadingIcon
					)}
					{children}
				</>
			)}
		</Button>
	);
}
