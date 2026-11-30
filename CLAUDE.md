# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server (Vite, localhost:5173 by default)
npm run build        # Production build (output to dist/)
npm run typecheck    # Run tsc (no emit)
```

## Product scope

This is the **player-facing** Seatide web app. It intentionally keeps only features that matter to players:

- 一键启动游戏（首页）
- 玩家个人统计（`/stats`, `/stats/:uuid`）
- 排行榜（`/leaderboard`）
- 聊天室（`/chat`）
- 更新日志（`/updates`，只读展示与点赞）
- 个人资料（`/profile`）

Admin/operator surfaces (tasks, ECS candidates, user management, server countdown, changelog management, economy) were removed from this app. The backend API is unchanged; those features are expected to move to a dedicated admin console. Do not re-introduce their front-end routes or request modules here without being asked.

## Architecture

This is a React Router 7 SPA (SSR disabled via `react-router.config.ts`). The backend API is at `http://localhost:45678`; development requests go through the Vite `/api` proxy to `/api/lab-v1`.

**Routing** (`app/routes.ts`): `layout/app.tsx` wraps all authenticated routes and renders the top navigation + footer:
- `/` → `routes/home.tsx` (player hub / one-click launch)
- `/start` → reuses `home.tsx` as a shareable shortcut: once data loads it opens the launch flow and replaces the URL with `/`
- `/stats` → `routes/stats-index.tsx` (redirects to the player's own stats or prompts for a whitelist binding)
- `/stats/:uuid` → `routes/game-statistics.tsx`
- `/leaderboard` → `routes/leaderboard.tsx`
- `/chat` → `routes/web-chat.tsx`
- `/updates` → `routes/updates.tsx` (changelog list with detail dialog and likes)
- `/profile` → `routes/profile.tsx`
- `/lor` → `routes/lor.tsx`, the standalone login/register page outside the app layout

There is no sidebar; player navigation is a sticky top header (`components/site-header.tsx`) with a mobile drawer and a light/dark theme toggle.

**Auth flow** (`app/utils/auth.ts`): The `Auth` object caches the user in memory and deduplicates concurrent `getUser()` calls. The layout route's `clientLoader` calls `Auth.isLoggedIn()` and redirects to `/lor` (mapped as `/login` by the server), preserving the target path as `?redirect=` via `app/utils/login-redirect.ts`. The login page does the inverse for already-authenticated users.

**Request layer**: `app/utils/requests.ts` provides `get`, `post`, `put`, `patch`, `del` helpers wrapping `fetch` with `credentials: 'include'`. Results are `{data, error}` tuples where exactly one is non-null. Individual API calls live in `app/utils/requests/`, aggregated in `Req.ts`.

**Launch flow** (`routes/home.tsx` + `components/home/launch-dialog.tsx`): The home page derives the launch mode from the active instance and server state:
- no instance → `oneclick_start_game`
- instance not deployed → `deploy`, then automatically `start_server`
- deployed and stopped ECS instance → `POST /instance/start`
- deployed and running → `start_server`
Progress is streamed with `useTaskSSE` and shown in the dialog. Confirming a launch closes the dialog by default so the home status-card animation is visible; the status card's「启动进度」button in its top-right actions reopens the progress view, and closing it never interrupts the task.

On desktop (`≥1024px`), the server status card is rendered in an absolutely positioned layer over the hero, so it can slide out to sit beside the welcome card whenever the server is online or a launch session is running, and slide back in once the server goes offline. Its initial position is derived from the first status fetch, and transitions are suppressed for that first placement so refreshing does not replay the animation. The layer's layout box always uses the outside geometry; the compact inset state is produced with `translate` + `scale`, so the chart never reflows during the animation. The hero width leads on the way out and lags on the way back (`STAGGER_MS`), while both cards share one height — the larger of the welcome content and the status card — with the status card's layer height animated to match and the panel clipping overflow. Below `lg` the card stays nested in the hero.

**SSE**: `app/utils/sse.ts` provides `connectTaskSSE` and `connectStateSSE` using `@microsoft/fetch-event-source`. Hooks: `useTaskSSE(taskId)` for launch progress, `useStateSSE(path, snapshotEvent, updateEvent)` for server status, instance status, and spot-interruption protection state. Both reconnect on visibility changes and clean up on unmount.

**State & context**: `UserContext` holds the current `User | null`; `McTranslationContext` holds Minecraft translation data for stat names; `ThemeContext` (`contexts/theme.tsx`) owns light/dark mode, applies `data-theme`/`.dark` to `<html>`, and persists the choice in `localStorage` under `seatide-theme`. The inline script in `index.html` applies the stored theme before React mounts to avoid a flash. `useStateNamed` returns `{current, set}` and is used in a few legacy components.

**UI stack**: HeroUI v3 (`@heroui/react` + `@heroui/styles`) on Tailwind CSS v4, plus lucide-react icons. HeroUI v3 uses compound components (`Card.Header`, `Tabs.Tab`, …) and no provider for components. Theme tokens are overridden in `app/app.css` (a sea-toned accent, `--background`, `--surface`, etc.) on top of HeroUI's default theme.

Dialogs use the local `components/dialog.tsx` portal wrapper built from HeroUI primitives, **not** HeroUI's `Modal.Backdrop` (its backdrop does not compose reliably with this app's Tailwind layer setup and paints over its own dialog). Keep using `Dialog` for modals. Full-height/fixed overlays should avoid HeroUI's Modal primitives for the same reason.

**Charts**: ECharts via `echarts-for-react`. `components/player-count-chart.tsx` reads the current theme to pick axis/tooltip colors. `skinview3d` renders the rotating player skin on the stats page.

**Types**: Domain types extend the `Model` base interface with GORM soft-delete fields (`ID`, `CreatedAt`, `UpdatedAt`, `DeletedAt`).

## Loading & empty state conventions

**Data fetching**: Prefer `useEffect` + `useState` over route loaders for page-level data. Route loaders block child rendering and create request waterfalls. Loaders are used only at the layout level for auth gating and on the login page.

**Empty states**: Use `components/empty-state.tsx` (`EmptyState` and `LoadingEmptyState`). For loading, prefer HeroUI `Skeleton` blocks that mirror the eventual layout over a spinner, especially on the home hero and stats page.

**Table loading**: There are no tables in the current player UI; leaderboard rows use skeleton blocks while loading.

**Card refresh**: The home page owns its refresh state and exposes a refresh button; leaf components do not manage independent refresh spinners.

## Backend References

Read directly from `~/code/go-aliyunmc-v2` when unsure about backend behavior. Keeping front-end logic aligned with the actual API (task types, permissions, instance lifecycle, SSE event names) avoids guesses.