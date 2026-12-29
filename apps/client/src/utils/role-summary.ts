/** 角色卡片短句摘要：让小朋友一眼看懂「主动技能」与「经过起点奖励」 */
export interface RoleShortSummary {
	/** 主动/核心技能一句话 */
	skill: string;
	/** 经过起点的奖励一句话 */
	bonus: string;
}

const ROLE_SHORT_SUMMARIES: Record<string, RoleShortSummary> = {
	猪猪: {
		skill: "两颗大骰子（2/4/5/6/7/9），但走路距离减半",
		bonus: "经过起点：骰子点数和 × 300 元",
	},
	股股嘎嘎: {
		skill: "回合开始可以偷看一支股票的内幕消息",
		bonus: "经过起点：2000 元 + 持仓市值 × 5% 分红",
	},
	魔法猫咪: {
		skill: "每次掷骰后 50% 概率重掷一颗骰子",
		bonus: "经过起点：掷命运骰子得 500 ~ 3000 元",
	},
	修狗: {
		skill: "付过路费时可双倍支付，让对手地皮降 1 级",
		bonus: "经过起点：2000 元 + 每块地皮 200 元",
	},
	瞎虾: {
		skill: "反方向走路（第一圈没有工资）",
		bonus: "第二圈 2500 元，之后每圈 3000 元",
	},
	河豚: {
		skill: "每付 3 次过路费，免除下一次过路费",
		bonus: "经过起点：2000 元，蓄气进度 +1",
	},
};

/** 获取角色短句摘要；未知角色退化为描述的前两句 */
export function getRoleShortSummary(role: { name: string; description: string }): RoleShortSummary {
	const mapped = ROLE_SHORT_SUMMARIES[role.name];
	if (mapped) return mapped;
	const text = String(role.description || "").replace(/\\n/g, "\n").trim();
	const sentences = text
		.split(/[。\n]+/)
		.map((item) => item.trim())
		.filter(Boolean);
	const first = sentences[0] || "点击右侧「？」查看完整技能";
	const bonusIndex = sentences.findIndex((item) => /起点|经过/.test(item));
	const bonus = bonusIndex >= 0 ? sentences[bonusIndex] : sentences[1] || "经过起点可以获得奖励";
	return { skill: first.length > 26 ? `${first.slice(0, 26)}…` : first, bonus: bonus.length > 28 ? `${bonus.slice(0, 28)}…` : bonus };
}
