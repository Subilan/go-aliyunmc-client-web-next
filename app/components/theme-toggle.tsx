import { Button, Dropdown, Label } from '@heroui/react';
import { CheckIcon, SunMoonIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from '~/contexts/theme';
import type { ThemeMode } from '~/contexts/theme';

const MODES = [
	{ id: 'light', label: '浅色', icon: SunIcon },
	{ id: 'dark', label: '深色', icon: MoonIcon },
	{ id: 'system', label: '跟随系统', icon: SunMoonIcon }
] as const satisfies ReadonlyArray<{ id: ThemeMode; label: string; icon: typeof SunIcon }>;

export default function ThemeToggle() {
	const { mode, isDark, setMode } = useTheme();
	const currentLabel = MODES.find(item => item.id === mode)?.label ?? '跟随系统';
	const TriggerIcon = mode === 'system' ? SunMoonIcon : isDark ? MoonIcon : SunIcon;

	return (
		<Dropdown>
			<Button
				isIconOnly
				variant="ghost"
				aria-label={`主题：${currentLabel}，切换主题`}
			>
				<TriggerIcon className="size-5" />
			</Button>
			<Dropdown.Popover placement="bottom end">
				<Dropdown.Menu onAction={key => setMode(key as ThemeMode)}>
					{MODES.map(item => {
						const Icon = item.icon;
						return (
							<Dropdown.Item key={item.id} id={item.id} textValue={item.label}>
								<Icon className="size-4 shrink-0" />
								<Label>{item.label}</Label>
								{mode === item.id && (
									<CheckIcon className="ml-auto size-4 shrink-0 text-accent" />
								)}
							</Dropdown.Item>
						);
					})}
				</Dropdown.Menu>
			</Dropdown.Popover>
		</Dropdown>
	);
}
