/**
 * 白名单条目。事实源在服务端数据库表 `whitelist_entries`，
 * 游戏插件直连该表只读查询。
 */
export interface WhitelistEntry {
	id: number;
	uuid: string;
	name: string;
	active: boolean;
	/** 已绑定该游戏账号的站点用户名，未绑定时为 null。 */
	bound_username: string | null;
	created_at: string;
	updated_at: string;
}
