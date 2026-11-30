import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
	mode: ThemeMode;
	isDark: boolean;
	setMode: (mode: ThemeMode) => void;
	toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
	mode: 'light',
	isDark: false,
	setMode: () => {},
	toggle: () => {}
});

const STORAGE_KEY = 'seatide-theme';

function initialMode(): ThemeMode {
	if (typeof window === 'undefined') return 'light';
	const stored = window.localStorage.getItem(STORAGE_KEY);
	if (stored === 'light' || stored === 'dark') return stored;
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyMode(mode: ThemeMode) {
	const root = document.documentElement;
	root.classList.toggle('dark', mode === 'dark');
	root.dataset.theme = mode;
	root.style.colorScheme = mode;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
	const [mode, setModeState] = useState<ThemeMode>(initialMode);

	useEffect(() => {
		applyMode(mode);
		window.localStorage.setItem(STORAGE_KEY, mode);
	}, [mode]);

	const setMode = useCallback((next: ThemeMode) => setModeState(next), []);
	const toggle = useCallback(
		() => setModeState(current => (current === 'dark' ? 'light' : 'dark')),
		[]
	);

	const value = useMemo(
		() => ({ mode, isDark: mode === 'dark', setMode, toggle }),
		[mode, setMode, toggle]
	);

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
	return useContext(ThemeContext);
}