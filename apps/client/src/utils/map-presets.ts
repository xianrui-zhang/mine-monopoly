/**
 * 内置地图预设
 *
 * 自动收集 `src/assets/maps` 目录下的全部 `.fpmap` 地图文件，
 * 新增内置地图时只需把文件放进该目录，无需改动业务代码。
 */
const mapModules = import.meta.glob("../assets/maps/*.fpmap", {
	query: "?url",
	import: "default",
	eager: true,
}) as Record<string, string>;

export interface BuiltinMapPreset {
	/** 地图名（默认取文件名去掉扩展名，与地图 JSON 中的 info.name 一致） */
	name: string;
	fileName: string;
	url: string;
}

/** 房间默认加载的内置地图文件名；若该文件不存在则取列表第一张 */
const DEFAULT_MAP_FILE_NAME = "星河大都会.fpmap";

/** 全部内置地图（默认地图排第一，其余按名称排序） */
export const BUILTIN_MAPS: BuiltinMapPreset[] = Object.entries(mapModules)
	.map(([path, url]) => {
		const fileName = path.split("/").pop() ?? path;
		return { name: fileName.replace(/\.fpmap$/i, ""), fileName, url };
	})
	.sort((a, b) => {
		if (a.fileName === DEFAULT_MAP_FILE_NAME) return -1;
		if (b.fileName === DEFAULT_MAP_FILE_NAME) return 1;
		return a.name.localeCompare(b.name, "zh-Hans-CN");
	});

/** 默认地图（列表为空时为 undefined） */
export const DEFAULT_BUILTIN_MAP: BuiltinMapPreset | undefined = BUILTIN_MAPS[0];
