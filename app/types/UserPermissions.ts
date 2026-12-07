/**
 * 后端 `/user/permissions` 返回的权限集合。
 * 管理端据此禁用无权执行的操作，最终仍以服务端校验为准。
 */
export interface UserPermissions {
	// 用户账户
	can_change_password: boolean;
	can_delete_account: boolean;
	can_bind_whitelist: boolean;
	can_unbind_whitelist: boolean;
	can_get_preferences: boolean;
	can_set_preferences: boolean;
	can_create_user: boolean;
	can_change_user_role: boolean;

	// 服务器
	can_query_server: boolean;
	can_stop_server: boolean;
	can_access_server_data: boolean;

	// 实例
	can_view_instances: boolean;
	can_delete_instance: boolean;
	can_create_custom_instance: boolean;

	// 任务
	can_view_tasks: boolean;
	can_view_task_output: boolean;
	can_trigger_task: boolean;
	can_run_backup: boolean;
	can_run_archive: boolean;

	// 状态监控
	can_watch_server_status: boolean;
	can_watch_instance_status: boolean;

	// 采样数据
	can_view_player_history: boolean;
	can_view_balance_history: boolean;

	// 白名单
	can_manage_whitelist: boolean;

	// 其他
	can_view_auto_archive_idle: boolean;
	can_manage_server_countdown: boolean;
}
