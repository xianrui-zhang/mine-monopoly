/**
 * 大富翁4 风格的「神明 / 随机事件卡」内置卡组
 * 与地图数据解耦，所有地图均可触发；附身状态以纯 JSON 存放在 Player 上，
 * 自动随 PlayerInfo 与存档快照同步/恢复。
 */

import type { FortuneCardNotice } from "@mine-monopoly/types";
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
	kind: "aura" | "cash";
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
}

export interface DeityEffect {
	/** 实例 ID */
	id: string;
	slug: string;
	name: string;
	emoji: string;
	color: string;
	description: string;
	gainMultiplier: number;
	loseMultiplier: number;
	tollMultiplier: number;
	remainingRounds: number;
	tags: string[];
}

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

export function createDeityEffect(card: FortuneCardDef): DeityEffect {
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
		remainingRounds: card.rounds ?? 3,
		tags: ["deity", card.id, `deity_${card.id}`],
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
