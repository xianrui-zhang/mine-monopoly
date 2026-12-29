/**
 * 街区连锁 / 垄断加成
 * 从地皮命名中自动推断街区（如「躺平地产-1号」「躺平地产-2号」同属「躺平地产街」），
 * 同街区可购买地皮 >= 2 块时构成一条商业街；同一玩家收齐整条街的全部地皮即形成「垄断」，该街区过路费翻倍。
 * 也支持通过地图地皮 exportData.district 显式指定街区名。
 */

export interface DistrictMember {
	/** 街区唯一标识（地皮前缀或显式名称） */
	key: string;
	/** 街区展示名（如「躺平地产街」） */
	name: string;
	/** 在街区内的序号（1 起） */
	index: number;
	/** 该街区可购买地皮总数 */
	total: number;
}

export interface DistrictGroup {
	key: string;
	name: string;
	propertyIds: string[];
}

export interface DistrictBuildResult {
	/** propertyId -> 所属街区信息 */
	membership: Map<string, DistrictMember>;
	/** 街区列表 */
	districts: DistrictGroup[];
}

export interface DistrictSourceProperty {
	id: string;
	name: string;
	sellCost: number;
	costList: number[];
	exportData?: Record<string, any> | null;
}

/** 从地皮名称中提取街区前缀：去掉末尾编号（如「-1号」「2号」「3」） */
export function extractDistrictPrefix(name: string): string | null {
	const trimmed = String(name ?? "").trim();
	if (!trimmed) return null;
	const match = trimmed.match(/^(.+?)[\s\-_－—–.·]*[0-9０-９]+(?:\s*号)?$/);
	if (!match) return null;
	const prefix = match[1].replace(/[\s\-_－—–.·]+$/, "").trim();
	return prefix || null;
}

/** 规范化街区展示名：前缀本身以街/区/路等结尾则直接使用，否则补「街」 */
export function formatDistrictName(prefix: string): string {
	if (/(街|区|城|路|道|广场|商圈|园|里|坊|巷)$/.test(prefix)) return prefix;
	return `${prefix}街`;
}

/** 根据地图地皮列表构建街区分组 */
export function buildDistricts(properties: DistrictSourceProperty[]): DistrictBuildResult {
	const groups = new Map<string, DistrictGroup>();
	for (const property of properties || []) {
		if (!property || !property.id) continue;
		// 仅把可购买且能产生过路费的地皮纳入街区，排除地铁站等特殊地皮
		if (!(property.sellCost > 0)) continue;
		if (!Array.isArray(property.costList) || !property.costList.some((c) => typeof c === "number" && c > 0)) continue;
		const explicitDistrict =
			property.exportData && typeof property.exportData.district === "string" ? property.exportData.district.trim() : "";
		const prefix = explicitDistrict || extractDistrictPrefix(property.name);
		if (!prefix) continue;
		let group = groups.get(prefix);
		if (!group) {
			group = { key: prefix, name: formatDistrictName(prefix), propertyIds: [] };
			groups.set(prefix, group);
		}
		group.propertyIds.push(property.id);
	}

	const membership = new Map<string, DistrictMember>();
	const districts: DistrictGroup[] = [];
	for (const group of groups.values()) {
		if (group.propertyIds.length < 2) continue;
		districts.push(group);
		group.propertyIds.forEach((id, index) => {
			membership.set(id, { key: group.key, name: group.name, index: index + 1, total: group.propertyIds.length });
		});
	}
	return { membership, districts };
}
