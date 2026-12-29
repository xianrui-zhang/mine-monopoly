export enum GamePhaseMark {
	GameRoundStart,

	//多个玩家阶段
	PlayerRoundStart,
	RollDice,
	PlayerMove,
	ArrivedEvent,
	PlayerRoundEnd,

	GameRoundEnd,
}

export enum OperateType {
	GameInitFinished = "GameInitFinished", //前端加载完毕
	RollDice = "RollDice", //前端掷骰子
	UseChanceCard = "UseChanceCard", //使用机会卡
	Animation = "AnimationComplete", //前端动画完成回馈

	MapResourceLoaded = "MapResourceLoaded", //地图资源加载完毕
	LoadingStarted = "LoadingStarted", //客机开始加载地图资源

	PauseGame = "PauseGame", //房主暂停游戏
	ResumeGame = "ResumeGame", //房主恢复游戏

	ConfirmDialogResult = "ConfirmDialogResult", //由服务端主机调起的dialog的结果返回
	TargetSelectDialogResult = "TargetSelectDialogResult", //由服务端主机调起的dialog的结果返回
	ItemSelectDialogResult = "ItemSelectDialogResult", //由服务端主机调起的dialog的结果返回
	/** 表单对话框结果 */
	FormDialogResult = "FormDialogResult",
	/** 答题结果返回（掷骰前答题） */
	QuizResult = "QuizResult",
	/** 答题弹窗可见确认（本地派对交接/引导期间不消耗答题时间） */
	QuizAck = "QuizAck",
	/** 随机事件卡确认（玩家看清卡片后点击继续） */
	FortuneCardAck = "FortuneCardAck",
	/** 使用手牌道具卡（遥控骰子、拆除卡等） */
	UseFortuneItem = "UseFortuneItem",
	/** 动态按钮点击 */
	DynamicButtonClick = "DynamicButtonClick",
	/** 当前玩家提交地图路径选择 */
	ChooseMapPath = "ChooseMapPath",
	/** 安全模式重试 */
	/** 安全模式放弃游戏 */
	SafeModeAbort = "SafeModeAbort",
	/** 安全模式存档并退出 */
	SafeModeSaveAndExit = "SafeModeSaveAndExit",
	/** 地图分块接收确认 */
	MapChunkAck = "MapChunkAck",
	/** 客户端请求主机重发权威对局状态（用于窗口恢复焦点后的渲染对账） */
	SyncGameData = "SyncGameData",
}
