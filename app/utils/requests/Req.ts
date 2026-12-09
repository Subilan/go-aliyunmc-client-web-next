import login from '~/utils/requests/login';
import logout from '~/utils/requests/logout';
import getProfile from '~/utils/requests/profile';
import register from '~/utils/requests/register';
import { getActiveInstance, startInstance, getSpotInterruption } from '~/utils/requests/instance';
import { getServerStatus, getInstanceStatus } from '~/utils/requests/state';
import { getPlayerCountRealtimeHistory } from '~/utils/requests/home';
import { triggerTask, getTask } from '~/utils/requests/task';
import changePassword from '~/utils/requests/change-password';
import deleteAccount from '~/utils/requests/delete-account';
import {
	bindWhitelist,
	refreshWhitelistName,
	unbindWhitelist
} from '~/utils/requests/whitelist';
import getPreferences from '~/utils/requests/get-preferences';
import updatePreferences from '~/utils/requests/update-preferences';
import { getAdvancements, getGameStats, getLeaderboard, getStatLeaderboard } from '~/utils/requests/game';
import getChatToken from '~/utils/requests/chat-token';
import { queryServer } from '~/utils/requests/server';
import { getChangelogs, toggleLike } from '~/utils/requests/changelog';
import { getForumAccount, updateForumAccountNickname } from '~/utils/requests/forum-account';

export const Req = {
	login,
	logout,
	getProfile,
	register,
	changePassword,
	deleteAccount,
	bindWhitelist,
	unbindWhitelist,
	refreshWhitelistName,
	getPreferences,
	updatePreferences,
	getActiveInstance,
	startInstance,
	getSpotInterruption,
	getServerStatus,
	getInstanceStatus,
	getPlayerCountRealtimeHistory,
	triggerTask,
	getTask,
	getAdvancements,
	getGameStats,
	getLeaderboard,
	getStatLeaderboard,
	getChatToken,
	queryServer,
	getChangelogs,
	toggleLike,
	getForumAccount,
	updateForumAccountNickname
};
