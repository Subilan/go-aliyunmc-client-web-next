# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server (Vite, localhost:5173 by default)
npm run build        # Production build (output to dist/)
npm run typecheck    # Run tsc (no emit)
```

## Product scope

This app has two surfaces: the **player-facing** Seatide experience and a dedicated **admin console** at `/admin` (rendered under the hash router as `#/admin`).

Player features:

- 一键启动游戏（首页）
- 玩家个人统计（`/stats`, `/stats/:uuid`）
- 排行榜（`/leaderboard`）
- 聊天室（`/chat`）
- 更新日志（`/updates`，只读展示与点赞）
- 个人资料（`/profile`）
- 问卷填写（`/survey/:token`，按公开 token 打开的独立页面；站内问卷未登录时引导登录后返回；每份问卷可选 HeroUI 或官网同款玻璃皮肤）

Admin console (`/admin`, operators and superusers only):

- 管理概览（`/admin`）
- 实例管理（`/admin/instances`）：创建/部署/启停实例、启动/关闭服务器、备份、归档、删除实例、关服倒计时、抢占式回收保护
- 任务管理（`/admin/tasks`）：任务统计、运行中任务、输出查看、中止
- 用户管理（`/admin/users`）：列表、搜索、封禁/解封、创建用户、角色变更
- 更新日志管理（`/admin/changelogs`）：发布、编辑、删除
- 问卷管理（`/admin/surveys`）：创建/编辑版本化问卷、切换填写页皮肤、启停、软删除、复制填写链接、查看提交记录

Admin request modules live in `app/utils/requests/` (`ban.ts`, `bss.ts`, `permissions.ts`, `server-countdown.ts`, `survey.ts`) alongside the existing task/instance/server/changelog modules. Player routes must stay player-facing; put new operator tooling under `/admin` rather than adding it back to the player layout.

## Architecture

This is a React Router 7 SPA (SSR disabled via `react-router.config.ts`). The backend API is at `http://localhost:45678`; development requests go through the Vite `/api` proxy to `/api/lab-v1`.

The router is created with `createHashRouter`, so all product paths appear after `#/` in the address bar (for example `/#/admin/instances`).

**Routing** (`app/routes.ts`): `layout/app.tsx` wraps all authenticated player routes and renders the top navigation + footer:
- `/` → `routes/home.tsx` (player hub / one-click launch)
- `/start` → reuses `home.tsx` as a shareable shortcut: once data loads it opens the launch flow and replaces the URL with `/`
- `/stats` → `routes/stats-index.tsx` (redirects to the player's own stats or prompts for a whitelist binding)
- `/stats/:uuid` → `routes/game-statistics.tsx`
- `/leaderboard` → `routes/leaderboard.tsx`
- `/chat` → `routes/web-chat.tsx`
- `/updates` → `routes/updates.tsx` (changelog list with detail dialog and likes)
- `/profile` → `routes/profile.tsx`
- `/lor` → `routes/lor.tsx`, the standalone login/register page outside the app layout
- `/survey/:token` → `routes/survey-fill.tsx`, the standalone survey fill page outside the app layout (guests can open it; 401 on a site-only survey renders a login prompt that returns to the same link)

The admin console is a sibling route tree under `layout/admin.tsx`, outside the player layout:

- `/admin` → `routes/admin/overview.tsx`
- `/admin/instances` → `routes/admin/instances.tsx`
- `/admin/tasks` → `routes/admin/tasks.tsx`
- `/admin/users` → `routes/admin/users.tsx`
- `/admin/changelogs` → `routes/admin/changelogs.tsx`
- `/admin/surveys` → `routes/admin/surveys.tsx` (versioned survey editor in `components/admin/survey-editor.tsx`; the answer model shared by both public skins is `components/survey/survey-model.ts`, and each skin has its own `heroui-survey.tsx` / `glass-survey.tsx`)

`adminLoader` reuses `Auth.getUser()`, redirects unauthenticated users to the login page, redirects basic users to `/`, and loads `UserPermissions` for button-level gating. The admin layout provides `UserContext` + `PermissionsContext` and renders the admin navbar (`AdminNavbar` in `components/navbar.tsx`).

There is exactly one navbar implementation (`components/navbar.tsx`): `PlayerNavbar` and `AdminNavbar` are prop configurations of it. It owns the sticky/blurred header, the hamburger drawer, the avatar/account dropdown, and the logout dialog; pages vary it through props (section name, nav items, account menu, main action, glass tone). The public survey shell and the glass survey skin reuse `PlayerNavbar` in guest mode. A light/dark theme toggle sits in every navbar except the glass tone, whose canvas is fixed dark. Operators and superusers also get a「管理控制台」entry in the account dropdown and mobile drawer.

**Auth flow** (`app/utils/auth.ts`): The `Auth` object caches the user in memory and deduplicates concurrent `getUser()` calls. The layout route's `clientLoader` calls `Auth.isLoggedIn()` and redirects to `/lor` (mapped as `/login` by the server), preserving the target path as `?redirect=` via `app/utils/login-redirect.ts`. The login page does the inverse for already-authenticated users.

**Request layer**: `app/utils/requests.ts` provides `get`, `post`, `put`, `patch`, `del` and `delResp` helpers wrapping `fetch` with `credentials: 'include'`. Results are `{data, error}` tuples where exactly one is non-null. Pass `allowEmpty` for endpoints that return a successful body-less response (the task interrupt endpoint returns `202` with no JSON); use `delResp` when a delete's error message needs to be shown. Individual API calls live in `app/utils/requests/`, aggregated in `Req.ts`.

**Launch flow** (`routes/home.tsx` + `components/home/launch-dialog.tsx`): The home page derives the launch mode from the active instance and server state:
- no instance → `oneclick_start_game`
- instance not deployed → `deploy`, then automatically `start_server`
- deployed and stopped ECS instance → `POST /instance/start`
- deployed and running → `start_server`
Progress is streamed with `useTaskSSE` and shown in the dialog. Confirming a launch closes the dialog by default so the home status-card animation is visible; the status card's「启动进度」button in its top-right actions reopens the progress view, and closing it never interrupts the task.

On desktop (`≥1024px`), the server status card is rendered in an absolutely positioned layer over the hero, so it can slide out to sit beside the welcome card whenever the server is online or a launch session is running, and slide back in once the server goes offline. Its initial position is derived from the first status fetch, and transitions are suppressed for that first placement so refreshing does not replay the animation. The layer's layout box always uses the outside geometry; the compact inset state is produced with `translate` + `scale`, so the chart never reflows during the animation. The hero width leads on the way out and lags on the way back (`STAGGER_MS`), while both cards share one height — the larger of the welcome content and the status card — with the status card's layer height animated to match and the panel clipping overflow. Below `lg` the card stays nested in the hero.

**SSE**: `app/utils/sse.ts` provides `connectTaskSSE` and `connectStateSSE` using `@microsoft/fetch-event-source`. `useTaskSSE(taskId)` tracks launch progress. `useLabStateSSE()` subscribes to server status, instance status, and spot-interruption protection state over one `/state/watch` connection so HTTP/1.1 dev pages do not exhaust the browser's per-origin connection pool. Streams reconnect on errors and clean up on unmount.

**State & context**: `UserContext` holds the current `User | null`; `McTranslationContext` holds Minecraft translation data for stat names; `PermissionsContext` (`contexts/permissions.ts`) holds the admin console's `UserPermissions`; `ThemeContext` (`contexts/theme.tsx`) owns the light/dark/system mode, resolves `system` from `prefers-color-scheme` (live), applies `data-theme`/`.dark` to `<html>`, and persists the choice in `localStorage` under `seatide-theme`. `components/theme-toggle.tsx` renders the three-way picker used by both headers. The inline script in `index.html` applies the stored theme before React mounts to avoid a flash. `useStateNamed` returns `{current, set}` and is used in a few legacy components.

**UI stack**: HeroUI v3 (`@heroui/react` + `@heroui/styles`) on Tailwind CSS v4, plus lucide-react icons. HeroUI v3 uses compound components (`Card.Header`, `Tabs.Tab`, …) and no provider for components. Theme tokens are overridden in `app/app.css` (a sea-toned accent, `--background`, `--surface`, etc.) on top of HeroUI's default theme.

Dialogs use the local `components/dialog.tsx` portal wrapper built from HeroUI primitives, **not** HeroUI's `Modal.Backdrop` (its backdrop does not compose reliably with this app's Tailwind layer setup and paints over its own dialog). Keep using `Dialog` for modals. Full-height/fixed overlays should avoid HeroUI's Modal primitives for the same reason.

**Charts**: ECharts via `echarts-for-react`. `components/player-count-chart.tsx` reads the current theme to pick axis/tooltip colors. `skinview3d` renders the rotating player skin on the stats page.

**Surveys**: the backend creates a new version only when title, description, or questions actually change; visibility/max submissions/enabled/skin do not version. The fill page freezes the `version` returned by `GET /survey/fill/:token` in memory, keeps no draft or recovery state, warns before unload, and submits that same version even if the survey has since changed. Submissions stay bound to their version, so the submissions dialog resolves answer labels from a per-version question cache (`GET /survey/:id?version=N`).

**Types**: Domain types extend the `Model` base interface with GORM soft-delete fields (`ID`, `CreatedAt`, `UpdatedAt`, `DeletedAt`).

## Loading & empty state conventions

**Data fetching**: Prefer `useEffect` + `useState` over route loaders for page-level data. Route loaders block child rendering and create request waterfalls. Loaders are used only at the layout level for auth gating and on the login page.

**Empty states**: Use `components/empty-state.tsx` (`EmptyState` and `LoadingEmptyState`). For loading, prefer HeroUI `Skeleton` blocks that mirror the eventual layout over a spinner, especially on the home hero and stats page.

**Table loading**: The player UI has no tables; leaderboard rows use skeleton blocks while loading. Admin list pages use HeroUI `Table` with `TableSkeletonRows` (`components/admin/admin-ui.tsx`) while fetching, and `PaginationBar` for 0-indexed pagination.

**Card refresh**: The home page owns its refresh state and exposes a refresh button; leaf components do not manage independent refresh spinners.

## Backend References

Read directly from `~/code/go-aliyunmc-v2` when unsure about backend behavior. Keeping front-end logic aligned with the actual API (task types, permissions, instance lifecycle, SSE event names) avoids guesses.
