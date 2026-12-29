/**
 * 大富翁4 风格的「神明 / 随机事件卡 / 道具卡」内置卡组
 * 与地图数据解耦，所有地图均可触发；附身状态与手牌道具卡均以纯 JSON 存放在 Player 上，
 * 自动随 PlayerInfo 与存档快照同步/恢复。
 */

import type { DeityEffectInfo, FortuneCardNotice, FortuneItemInfo, FortuneItemTargetType } from "@mine-monopoly/types";
export type { FortuneCardNotice };

export type FortuneTheme = "blessing" | "curse" | "neutral";

export interface FortuneCardDef {
	id: string;
	name: string;
	emoji: string;
	color: string;
	accent: string;
	theme: FortuneTheme;
	description: string;
	effectText: string;
	weight: number;
	kind: "aura" | "cash" | "item";
	/** 附身持续回合数 */
	rounds?: number;
	/** 收钱倍率（默认 1） */
	gainMultiplier?: number;
	/** 付钱倍率（默认 1） */
	loseMultiplier?: number;
	/** 过路费倍率，0 表示免付过路费 */
	tollMultiplier?: number;
	/** 即时金额（正数获得，负数扣除；结算时乘以当前通胀倍率） */
	cash?: number;
	/** 道具卡掉落对应的道具 ID */
	itemId?: string;
}

/** 兼容旧命名：附身状态即 DeityEffectInfo */
export type DeityEffect = DeityEffectInfo;

export interface FortuneItemDef {
	itemId: string;
	name: string;
	emoji: string;
	color: string;
	accent: string;
	description: string;
	effectText: string;
	targetType: FortuneItemTargetType;
}

/** 天使卡 / 乌云卡生成的附身效果定义（不进入随机事件抽卡池） */
export const ANGEL_AURA_CARD: FortuneCardDef = {
	id: "angel",
	name: "天使庇佑",
	emoji: "👼",
	color: "#38bdf8",
	accent: "#e0f2fe",
	theme: "blessing",
	description: "天使降临，庇佑平安。",
	effectText: "付钱减半（含过路费），持续 3 回合",
	weight: 0,
	kind: "aura",
	rounds: 3,
	gainMultiplier: 1,
	loseMultiplier: 0.5,
	tollMultiplier: 1,
};

export const DEMON_AURA_CARD: FortuneCardDef = {
	id: "demon",
	name: "乌云缠身",
	emoji: "⛈️",
	color: "#64748b",
	accent: "#e2e8f0",
	theme: "curse",
	description: "头顶飘来一朵小乌云，运气有点背。",
	effectText: "所有支出翻倍，持续 3 回合",
	weight: 0,
	kind: "aura",
	rounds: 3,
	gainMultiplier: 1,
	loseMultiplier: 2,
	tollMultiplier: 1,
};

export const FORTUNE_CARDS: FortuneCardDef[] = [
	{
		id: "wealth_god",
		name: "财神附身",
		emoji: "💰",
		color: "#e6a817",
		accent: "#fff3c4",
		theme: "blessing",
		description: "财神爷降临，金银财宝滚滚而来！",
		effectText: "收钱翻倍，且免付过路费，持续 3 回合",
		weight: 10,
		kind: "aura",
		rounds: 3,
		gainMultiplier: 2,
		loseMultiplier: 1,
		tollMultiplier: 0,
	},
	{
		id: "misfortune_god",
		name: "衰神附身",
		emoji: "🌧️",
		color: "#475569",
		accent: "#e2e8f0",
		theme: "curse",
		description: "衰神缠身，出门没看黄历……",
		effectText: "付钱翻倍、收钱减半，持续 3 回合",
		weight: 10,
		kind: "aura",
		rounds: 3,
		gainMultiplier: 0.5,
		loseMultiplier: 2,
		tollMultiplier: 1,
	},
	{
		id: "land_god",
		name: "土地神护佑",
		emoji: "🏯",
		color: "#16a34a",
		accent: "#dcfce7",
		theme: "blessing",
		description: "脚下的土地都站在你这边。",
		effectText: "免付过路费，持续 3 回合",
		weight: 8,
		kind: "aura",
		rounds: 3,
		gainMultiplier: 1,
		loseMultiplier: 1,
		tollMultiplier: 0,
	},
	{
		id: "thief_god",
		name: "小人缠身",
		emoji: "🕷️",
		color: "#7c3aed",
		accent: "#ede9fe",
		theme: "curse",
		description: "总有小人惦记着你的钱包。",
		effectText: "所有支出增加 50%，持续 3 回合",
		weight: 7,
		kind: "aura",
		rounds: 3,
		gainMultiplier: 1,
		loseMultiplier: 1.5,
		tollMultiplier: 1,
	},
	{
		id: "lucky_star",
		name: "福星高照",
		emoji: "🧧",
		color: "#dc2626",
		accent: "#fee2e2",
		theme: "blessing",
		description: "鸿运当头，天降红包！",
		effectText: "立即获得 1500 × 通胀倍率的奖金",
		weight: 10,
		kind: "cash",
		cash: 1500,
	},
	{
		id: "lottery",
		name: "彩票中奖",
		emoji: "🎫",
		color: "#0284c7",
		accent: "#e0f2fe",
		theme: "blessing",
		description: "随手买的彩票居然中了大奖！",
		effectText: "立即获得 2500 × 通胀倍率的奖金",
		weight: 7,
		kind: "cash",
		cash: 2500,
	},
	{
		id: "hospital",
		name: "医药费",
		emoji: "🏥",
		color: "#0f766e",
		accent: "#ccfbf1",
		theme: "curse",
		description: "不小心着凉了，去趟医院。",
		effectText: "立即支付 1000 × 通胀倍率的医药费",
		weight: 9,
		kind: "cash",
		cash: -1000,
	},
	{
		id: "fine",
		name: "交通罚单",
		emoji: "📋",
		color: "#b45309",
		accent: "#fef3c7",
		theme: "curse",
		description: "违规驾驶被贴了罚单。",
		effectText: "立即支付 800 × 通胀倍率的罚金",
		weight: 9,
		kind: "cash",
		cash: -800,
	},
	{
		id: "remote_dice",
		name: "遥控骰子",
		emoji: "🎲",
		color: "#2563eb",
		accent: "#dbeafe",
		theme: "blessing",
		description: "想掷几点就掷几点！",
		effectText: "获得道具卡：指定本次掷骰的总点数，已加入手牌",
		weight: 8,
		kind: "item",
		itemId: "remote_dice",
	},
	{
		id: "demolition",
		name: "拆除卡",
		emoji: "🧨",
		color: "#dc2626",
		accent: "#fee2e2",
		theme: "neutral",
		description: "拆迁队随时待命。",
		effectText: "获得道具卡：拆除对手的定时炸弹或其最高级房产 1 级，已加入手牌",
		weight: 8,
		kind: "item",
		itemId: "demolition",
	},
	{
		id: "robot_doll",
		name: "机器娃娃",
		emoji: "🤖",
		color: "#0ea5e9",
		accent: "#e0f2fe",
		theme: "blessing",
		description: "万能小机器人帮你扫清霉运。",
		effectText: "获得道具卡：清除自身负面附身与炸弹，并获得 2 回合土地神护佑，已加入手牌",
		weight: 7,
		kind: "item",
		itemId: "robot_doll",
	},
	{
		id: "tax_card",
		name: "礼物卡",
		emoji: "🎁",
		color: "#b45309",
		accent: "#fef3c7",
		theme: "neutral",
		description: "向对手要一份小礼物吧。",
		effectText: "获得道具卡：向一名对手收取其现金的 10%（最多 2000×通胀倍率），已加入手牌",
		weight: 7,
		kind: "item",
		itemId: "tax_card",
	},
	{
		id: "time_bomb",
		name: "定时炸弹",
		emoji: "💣",
		color: "#374151",
		accent: "#e5e7eb",
		theme: "curse",
		description: "滴答滴答……",
		effectText: "获得道具卡：放在对手身上，3 回合后爆炸损失 1500×通胀倍率，已加入手牌",
		weight: 8,
		kind: "item",
		itemId: "time_bomb",
	},
	{
		id: "angel_card",
		name: "天使卡",
		emoji: "👼",
		color: "#38bdf8",
		accent: "#e0f2fe",
		theme: "blessing",
		description: "天使降临，庇佑平安。",
		effectText: "获得道具卡：指定一名玩家获得 3 回合「天使庇佑」，付钱减半，已加入手牌",
		weight: 7,
		kind: "item",
		itemId: "angel_card",
	},
	{
		id: "demon_card",
		name: "乌云卡",
		emoji: "⛈️",
		color: "#64748b",
		accent: "#e2e8f0",
		theme: "curse",
		description: "给对手头顶招来一朵小乌云。",
		effectText: "获得道具卡：指定一名对手乌云缠身 3 回合，所有支出翻倍，已加入手牌",
		weight: 7,
		kind: "item",
		itemId: "demon_card",
	},
	{
		id: "swap_land",
		name: "换地卡",
		emoji: "🔄",
		color: "#0d9488",
		accent: "#ccfbf1",
		theme: "neutral",
		description: "风水轮流转，换块地试试。",
		effectText: "获得道具卡：用自己一块地皮交换对手的一块地皮，已加入手牌",
		weight: 7,
		kind: "item",
		itemId: "swap_land",
	},
	{
		id: "buy_land",
		name: "购地卡",
		emoji: "🏷️",
		color: "#d97706",
		accent: "#fef3c7",
		theme: "neutral",
		description: "强行收购，价高者得。",
		effectText: "获得道具卡：按地价强制购买对手的一块地皮，已加入手牌",
		weight: 7,
		kind: "item",
		itemId: "buy_land",
	},
	{
		id: "snatch_card",
		name: "魔法手套",
		emoji: "🧤",
		color: "#7c3aed",
		accent: "#ede9fe",
		theme: "neutral",
		description: "想要的东西，伸手拿过来！",
		effectText: "获得道具卡：从对手手里拿走一张道具卡或 800×通胀倍率现金，已加入手牌",
		weight: 7,
		kind: "item",
		itemId: "snatch_card",
	},
];

export const FORTUNE_ITEMS: FortuneItemDef[] = [
	{
		itemId: "remote_dice",
		name: "遥控骰子",
		emoji: "🎲",
		color: "#2563eb",
		accent: "#dbeafe",
		description: "想掷几点就掷几点！",
		effectText: "指定本次掷骰的总点数",
		targetType: "dice",
	},
	{
		itemId: "demolition",
		name: "拆除卡",
		emoji: "🧨",
		color: "#dc2626",
		accent: "#fee2e2",
		description: "拆迁队随时待命。",
		effectText: "选择一名对手：优先拆除其身上的定时炸弹，否则拆除其最高等级房产 1 级",
		targetType: "player",
	},
	{
		itemId: "robot_doll",
		name: "机器娃娃",
		emoji: "🤖",
		color: "#0ea5e9",
		accent: "#e0f2fe",
		description: "万能小机器人帮你扫清霉运。",
		effectText: "清除自身所有负面附身与定时炸弹，并获得 2 回合土地神护佑",
		targetType: "none",
	},
	{
		itemId: "tax_card",
		name: "礼物卡",
		emoji: "🎁",
		color: "#b45309",
		accent: "#fef3c7",
		description: "向对手要一份小礼物吧。",
		effectText: "选择一名对手：向其收取现金的 10% 作为礼物（最多 2000 × 通胀倍率）",
		targetType: "player",
	},
	{
		itemId: "time_bomb",
		name: "定时炸弹",
		emoji: "💣",
		color: "#374151",
		accent: "#e5e7eb",
		description: "滴答滴答……",
		effectText: "选择一名对手放置定时炸弹，3 回合后爆炸损失 1500 × 通胀倍率（可用拆除卡/机器娃娃拆除）",
		targetType: "player",
	},
	{
		itemId: "angel_card",
		name: "天使卡",
		emoji: "👼",
		color: "#38bdf8",
		accent: "#e0f2fe",
		description: "天使降临，庇佑平安。",
		effectText: "选择一名玩家（含自己）：获得 3 回合「天使庇佑」，付钱减半（含过路费）",
		targetType: "anyPlayer",
	},
	{
		itemId: "demon_card",
		name: "乌云卡",
		emoji: "⛈️",
		color: "#64748b",
		accent: "#e2e8f0",
		description: "给对手头顶招来一朵小乌云。",
		effectText: "选择一名对手：乌云缠身 3 回合，所有支出翻倍",
		targetType: "player",
	},
	{
		itemId: "swap_land",
		name: "换地卡",
		emoji: "🔄",
		color: "#0d9488",
		accent: "#ccfbf1",
		description: "风水轮流转，换块地试试。",
		effectText: "选择对手的一块地皮：用自己价值最接近的一块地皮与之交换（房屋等级一并交换，自己需有地皮）",
		targetType: "property",
	},
	{
		itemId: "buy_land",
		name: "购地卡",
		emoji: "🏷️",
		color: "#d97706",
		accent: "#fef3c7",
		description: "强行收购，价高者得。",
		effectText: "选择对手的一块地皮：按「地价 + 已建房屋投入」支付现金强制购买（现金需足够）",
		targetType: "property",
	},
	{
		itemId: "snatch_card",
		name: "魔法手套",
		emoji: "🧤",
		color: "#7c3aed",
		accent: "#ede9fe",
		description: "想要的东西，伸手拿过来！",
		effectText: "选择一名对手：随机拿走其一张道具卡；对方无道具卡或自己手牌已满时，拿走 800 × 通胀倍率 现金",
		targetType: "player",
	},
];

/** 按权重抽取一张随机事件卡 */
export function drawFortuneCard(): FortuneCardDef {
	const total = FORTUNE_CARDS.reduce((sum, c) => sum + c.weight, 0);
	let roll = Math.random() * total;
	for (const card of FORTUNE_CARDS) {
		roll -= card.weight;
		if (roll <= 0) return card;
	}
	return FORTUNE_CARDS[0];
}

export function getFortuneCardDef(cardId: string): FortuneCardDef | undefined {
	return FORTUNE_CARDS.find((c) => c.id === cardId);
}

export function getFortuneItemDef(itemId: string): FortuneItemDef | undefined {
	return FORTUNE_ITEMS.find((i) => i.itemId === itemId);
}

export function createDeityEffect(card: FortuneCardDef, remainingRounds?: number): DeityEffectInfo {
	return {
		id: `deity-${card.id}-${Math.random().toString(36).slice(2, 10)}`,
		slug: card.id,
		name: card.name,
		emoji: card.emoji,
		color: card.color,
		description: card.effectText,
		gainMultiplier: card.gainMultiplier ?? 1,
		loseMultiplier: card.loseMultiplier ?? 1,
		tollMultiplier: card.tollMultiplier ?? 1,
		remainingRounds: remainingRounds ?? card.rounds ?? 3,
		tags: ["deity", card.id, `deity_${card.id}`],
	};
}

export function createFortuneItem(def: FortuneItemDef): FortuneItemInfo {
	return {
		id: `item-${def.itemId}-${Math.random().toString(36).slice(2, 10)}`,
		itemId: def.itemId,
		name: def.name,
		emoji: def.emoji,
		color: def.color,
		accent: def.accent,
		description: def.description,
		effectText: def.effectText,
		targetType: def.targetType,
	};
}

export function buildFortuneCardNotice(
	card: FortuneCardDef,
	playerId: string,
	playerName: string,
	duration = 2000,
): FortuneCardNotice {
	return {
		cardId: card.id,
		name: card.name,
		emoji: card.emoji,
		color: card.color,
		accent: card.accent,
		theme: card.theme,
		description: card.description,
		effectText: card.effectText,
		playerId,
		playerName,
		duration,
	};
}
