import { TargetSelectType } from "../../../../types/enums/game/game";
import { UserInRoomInfo } from "../item";
import { DiceInfo } from "../util";
import { UISchema } from "./ui";
import { IGameProcessExportData } from "./core";
import type { MapPathRuntimeState } from "../map";

/**
 * 游戏数据接口
 * 用于同步游戏状态到客户端
 */
export interface GameData {
	/** 导出数据（游戏进程扩展数据） */
	exportData: IGameProcessExportData;

	/** 当前回合玩家 ID */
	currentPlayerIdInRound: string;

	/** 当前回合数 */
	currentRound: number;

	/** 当前倍率 */
	currentMultiplier: number;

	/** 玩家列表 */
	players: PlayerInfo[];

	/** 地图路径会话状态；旧客户端和旧存档可省略。 */
	mapPathRuntimeState?: MapPathRuntimeState;

	/** 地产列表 */
	properties: PropertyInfo[];

	/** 是否游戏结束 */
	isGameOver: boolean;

	/** 游戏结束时的玩家排名（玩家ID数组，索引0为第一名） */
	rankedPlayerIds: string[];
}

/**
 * 玩家信息接口
 * 用于同步玩家状态到客户端
 */
export interface PlayerInfo {
	/** 玩家唯一标识 */
	id: string;

	/** 用户信息 */
	user: UserInRoomInfo;

	/** 骰子列表 */
	dices: DiceInfo[];

	/** 金钱数量 */
	money: number;

	/** 拥有的地产列表 */
	properties: PropertyInfo[];

	/** 拥有的机会卡列表 */
	chanceCards: ChanceCardClientInfo[];

	/** 玩家身上的 Buff 列表 */
	buff: Buff[];

	/**
	 * 当前位置地图项 ID。
	 * MapPath V2 的位置事实；未提供时由旧 positionIndex + mapIndex 兼容恢复。
	 */
	positionMapItemId?: string;

	/**
	 * 旧版线性位置索引。
	 * @deprecated 仅供旧 UI、effectCode 和旧存档兼容；新逻辑应读取 positionMapItemId。
	 */
	positionIndex: number;

	/** 停止回合数 */
	stop: number;

	/** 是否破产 */
	isBankrupted: boolean;

	/** 是否离线 */
	isOffline: boolean;
	/** 是否为 AI 托管 */
	isAI: boolean;
	/** AI 是否正在思考（请求决策中） */
	isThinking: boolean;

	/** 玩家信息展示 UI Schema */
	infoDisplay: UISchema;

	/** 随机事件附身状态（财神/衰神等） */
	deityEffects?: DeityEffectInfo[];

	/** 手牌道具卡（遥控骰子、拆除卡等） */
	fortuneItems?: FortuneItemInfo[];

	/** 身上的定时炸弹（若有） */
	bomb?: PlayerBombInfo | null;

	/** 当前连续答对题数，答错或超时归零；奖励按累计答对题数计算 */
	quizStreak?: number;

	/** 本局累计答对题数（含认真订正，永不清零，突出累计进步） */
	quizCorrectTotal?: number;

	/** 本局最长连续答对记录 */
	quizBestStreak?: number;
}

/** 附身状态信息 */
export interface DeityEffectInfo {
	/** 实例 ID */
	id: string;
	/** 卡组标识 */
	slug: string;
	name: string;
	emoji: string;
	color: string;
	description: string;
	/** 收钱倍率 */
	gainMultiplier: number;
	/** 付钱倍率 */
	loseMultiplier: number;
	/** 过路费倍率，0 为免付 */
	tollMultiplier: number;
	/** 剩余回合数 */
	remainingRounds: number;
	tags: string[];
}

/** 道具卡目标类型：无目标 / 选择对手 / 选择任意玩家（含自己） / 选择骰子点数 / 选择地皮 */
export type FortuneItemTargetType = "none" | "player" | "anyPlayer" | "dice" | "property";

/** 手牌道具卡信息 */
export interface FortuneItemInfo {
	/** 实例 ID */
	id: string;
	/** 道具卡类型 ID */
	itemId: string;
	name: string;
	emoji: string;
	color: string;
	accent: string;
	description: string;
	/** 效果说明 */
	effectText: string;
	targetType: FortuneItemTargetType;
}

/** 玩家身上的定时炸弹 */
export interface PlayerBombInfo {
	/** 剩余回合数，归零时爆炸 */
	remainingRounds: number;
}

/**
 * 地产信息接口
 * 用于同步地产状态到客户端
 */
export interface PropertyInfo {
	/** 地产唯一标识 */
	id: string;

	/** 地产名称 */
	name: string;

	/** 出售价格 */
	sellCost: number;

	/** 建造/升级费用 */
	buildCost: number;

	/** 当前等级 */
	level: number;

	/** 最大等级 */
	maxLevel: number;

	/** 各等级过路费列表 */
	costList: number[];

	/** 建筑模型 ID 列表 */
	buildingModelIdList?: string[];

	/** 自定义扩展数据 */
	exportData?: Record<string, any>;

	/** 地产所有者信息 */
	owner?: UserInRoomInfo;

	/** 自定义效果配置 */
	custom?: PropertyCustom;

	/** 自定义 UI */
	customUI: string | undefined;

	/** 所属商业街区与垄断状态（街区连锁玩法） */
	district?: PropertyDistrictInfo;
}

/** 地皮所属街区信息 */
export interface PropertyDistrictInfo {
	/** 街区唯一标识 */
	key: string;
	/** 街区展示名，如「躺平地产街」 */
	name: string;
	/** 该街区地皮总数 */
	total: number;
	/** 垄断该街区的玩家 ID（整条街全部属于同一玩家时存在） */
	monopolyOwnerId?: string;
	/** 垄断该街区的玩家名称 */
	monopolyOwnerName?: string;
	/** 该地块是否正享受街区垄断加成（过路费 ×2） */
	monopolyBonus?: boolean;
}

/**
 * 地产自定义配置接口
 * 用于定义地产的特殊效果
 */
export interface PropertyCustom {
	/** 效果代码（TypeScript 代码字符串） */
	effectCode: string;

	/** 效果描述 */
	description: string;
}

/**
 * 机会卡客户端信息接口
 * 用于显示机会卡信息（不包含 effectCode）
 */
export interface ChanceCardClientInfo extends Omit<ChanceCardInstanceInfo, "effectCode"> {}

/**
 * 机会卡实例信息接口
 * 表示一张具体的机会卡实例
 */
export interface ChanceCardInstanceInfo extends ChanceCardInfo {
	/** 源 ID（指向 ChanceCardInfo） */
	sourceId: string;
}

/**
 * 机会卡信息接口
 * 定义机会卡的基本信息
 */
export interface ChanceCardInfo {
	/** 机会卡唯一标识 */
	id: string;

	/** 机会卡名称 */
	name: string;

	/** 机会卡描述 */
	description: string;

	/** 图标 ID */
	iconId: string;

	/** 卡片颜色 */
	color: string;

	/** 效果代码（TypeScript 代码字符串） */
	effectCode: string;

	/** 目标选择类型 */
	type: TargetSelectType;
}

/**
 * Buff 展示信息（统一类型，修饰器 meta 和独立 buff 共用）
 */
export interface BuffDisplay {
	/** 名称 */
	name: string;
	/** 描述 */
	description: string;
	/** 来源 */
	source: string;
	/** 触发时机名称（可选，独立 buff 不一定有） */
	triggerTiming?: string;
	/** 标签（用于分组、查找等） */
	tags?: string[];
}

/**
 * Buff 接口
 * 表示玩家身上的临时效果
 */
export interface Buff extends BuffDisplay {
	/** Buff 唯一标识 */
	id: string;
	/** 剩余触发次数（可选，不设则不显示） */
	triggerTimes?: number;
}
