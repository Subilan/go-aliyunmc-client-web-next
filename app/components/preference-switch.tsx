import { Label, Switch } from '@heroui/react';

/**
 * 偏好设置里的开关行：左侧标题与说明，右侧开关，与个人资料页保持一致。
 */
export default function PreferenceSwitch(props: {
	title: string;
	description: string;
	selected: boolean;
	onChange: (value: boolean) => void;
	disabled?: boolean;
}) {
	return (
		<Switch
			isSelected={props.selected}
			onChange={props.onChange}
			isDisabled={props.disabled}
			className="w-full"
		>
			{/* Control 必须放在 Content（label）内部，否则点击开关本身无法切换。 */}
			<Switch.Content className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<span className="min-w-0">
					<Label>{props.title}</Label>
					<span className="mt-0.5 block text-xs leading-relaxed font-normal text-muted">
						{props.description}
					</span>
				</span>
				<Switch.Control>
					<Switch.Thumb />
				</Switch.Control>
			</Switch.Content>
		</Switch>
	);
}