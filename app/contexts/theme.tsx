import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextValue {
	mode: ThemeMode;
	isDark: boolean;
	setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
	mode: 'system',
	isDark: false,
	setMode: () => {}
});

const STORAGE_KEY = 'seatide-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function initialMode(): ThemeMode {
	if (typeof window === 'undefined') return 'system';
	const stored = window.localStorage.getItem(STORAGE_KEY);
	if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
	return 'system';
}

function applyMode(isDark: boolean) {
	const root = document.documentElement;
	root.classList.toggle('dark', isDark);
	root.dataset.theme = isDark ? 'dark' : 'light';
	root.style.colorScheme = isDark ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
	const [mode, setModeState] = useState<ThemeMode>(initialMode);
	const [systemDark, setSystemDark] = useState(
		() => typeof window !== 'undefined' && window.matchMedia(DARK_QUERY).matches
	);

	useEffect(() => {
		if (mode !== 'system') return;
		const mql = window.matchMedia(DARK_QUERY);
		const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
		setSystemDark(mql.matches);
		mql.addEventListener('change', onChange);
		return () => mql.removeEventListener('change', onChange);
	}, [mode]);

	const isDark = mode === 'dark' || (mode === 'system' && systemDark);

	useEffect(() => {
		applyMode(isDark);
		window.localStorage.setItem(STORAGE_KEY, mode);
	}, [isDark, mode]);

	const setMode = useCallback((next: ThemeMode) => setModeState(next), []);

	const value = useMemo(() => ({ mode, isDark, setMode }), [mode, isDark, setMode]);

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
	return useContext(ThemeContext);
}
