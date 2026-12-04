export interface ForumAccount {
	has_account: boolean;
	nickname: string | null;
	/** 论坛资料创建时间，即首次登录论坛的时间；没有论坛账号时为 null。 */
	joined_at: string | null;
}
