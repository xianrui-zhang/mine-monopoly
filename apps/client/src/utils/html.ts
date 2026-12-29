import { PropertyInfo, UISchema } from "@mine-monopoly/types";

export function generatePropertySchema(property: PropertyInfo): UISchema {
	const costList: UISchema[] = property.costList.map((cost, index) => ({
		id: `cost-item-${index}`,
		type: "div",
		style: {
			display: "flex",
			justifyContent: "space-between",
			alignItems: "center",
			fontSize: "1.1rem",
			width: "70%",
			marginBottom: "1rem",
		},
		children: [
			{
				id: `cost-label-${index}`,
				type: "text",
				content: `LV${index} 过路费`,
				style: {
					flex: "1",
					textAlign: "center",
				},
			},
			{
				id: `cost-value-${index}`,
				type: "text",
				content: String(cost),
				style: {
					flex: "1",
					textAlign: "center",
					color: "var(--fp-color-secondary)",
					textShadow: "var(--fp-text-shadow)",
				},
			},
		],
	}));

	// 街区连锁信息
	const district = property.district;
	const districtRow: UISchema[] = district
		? [
				{
					id: "property-district",
					type: "div",
					style: {
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
						fontSize: "1rem",
						width: "70%",
						marginBottom: "0.8rem",
						padding: "0.3rem 0.5rem",
						borderRadius: "0.5rem",
						background: district.monopolyBonus ? "linear-gradient(135deg, #fef3c7, #fde68a)" : "rgba(255, 251, 235, 0.85)",
						border: district.monopolyBonus ? "1px solid #f59e0b" : "1px dashed rgba(180, 83, 9, 0.4)",
						color: "#92400e",
					},
					children: [
						{
							id: "district-label",
							type: "text",
							content: "街区连锁",
							style: { flex: "1", textAlign: "center", fontSize: "0.85rem" },
						},
						{
							id: "district-value",
							type: "text",
							content: district.monopolyBonus
								? `${district.name} · 🏆垄断×2`
								: `${district.name}（共${district.total}块）`,
							style: { flex: "1.6", textAlign: "center", fontWeight: "bold", fontSize: "0.9rem" },
						},
					],
				},
			]
		: [];

	return {
		id: "property-info",
		type: "div",
		style: {
			width: "100%",
			display: "flex",
			flexDirection: "column",
			justifyContent: "space-around",
			alignItems: "center",
		},
		children: [
			{
				id: "property-name",
				type: "div",
				style: {
					display: "flex",
					justifyContent: "space-between",
					alignItems: "center",
					fontSize: "1.1rem",
					width: "70%",
					marginBottom: "1rem",
				},
				children: [
					{
						id: "name-text",
						type: "text",
						content: property.name,
						style: {
							textAlign: "center",
							fontSize: "1.5rem",
							color: "var(--fp-color-primary)",
							width: "100%",
						},
					},
				],
			},
			{
				id: "building-level",
				type: "div",
				style: {
					display: "flex",
					justifyContent: "space-between",
					alignItems: "center",
					fontSize: "1.1rem",
					width: "70%",
					marginBottom: "1rem",
				},
				children: [
					{
						id: "level-label",
						type: "text",
						content: "当前建筑等级",
						style: {
							flex: "1",
							textAlign: "center",
						},
					},
					{
						id: "level-value",
						type: "text",
						content: `LV ${property.level}`,
						style: {
							flex: "1",
							textAlign: "center",
							color: "var(--fp-color-secondary)",
							textShadow: "var(--fp-text-shadow)",
						},
					},
				],
			},
			{
				id: "build-cost",
				type: "div",
				style: {
					display: "flex",
					justifyContent: "space-between",
					alignItems: "center",
					fontSize: "1.1rem",
					width: "70%",
					marginBottom: "1rem",
				},
				children: [
					{
						id: "build-cost-label",
						type: "text",
						content: "升级费用",
						style: {
							flex: "1",
							textAlign: "center",
						},
					},
					{
						id: "build-cost-value",
						type: "text",
						content: String(property.buildCost),
						style: {
							flex: "1",
							textAlign: "center",
							color: "var(--fp-color-secondary)",
							textShadow: "var(--fp-text-shadow)",
						},
					},
				],
			},
			{
				id: "sell-cost",
				type: "div",
				style: {
					display: "flex",
					justifyContent: "space-between",
					alignItems: "center",
					fontSize: "1.1rem",
					width: "70%",
					marginBottom: "1rem",
				},
				children: [
					{
						id: "sell-cost-label",
						type: "text",
						content: "空地价格",
						style: {
							flex: "1",
							textAlign: "center",
						},
					},
					{
						id: "sell-cost-value",
						type: "text",
						content: String(property.sellCost),
						style: {
							flex: "1",
							textAlign: "center",
							color: "var(--fp-color-secondary)",
							textShadow: "var(--fp-text-shadow)",
						},
					},
				],
			},
			...districtRow,
			...costList,
		],
	};
}
