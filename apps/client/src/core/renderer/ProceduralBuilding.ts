import * as THREE from "three";

/**
 * 程序化 3D 建筑：按等级生成外观明显不同的房屋（空地 → 平房 → 双层小楼 → 多层酒店），
 * 无需额外下载或内置模型素材，升级时一眼就能看出变化。
 */

const PALETTE = {
	grass: "#7ec46a",
	grassDark: "#5e9c4f",
	wall: "#f6e7c9",
	wallShade: "#e7d1ac",
	roof: "#d05a3f",
	roofDark: "#9c3d2a",
	wood: "#8a5a34",
	frame: "#5d452f",
	glass: "#9fd9f0",
	glassGlow: "#ffe9a8",
	neutral: "#c9cdd4",
	stone: "#e5dcc8",
};

function mat(color: string, extra?: THREE.MeshStandardMaterialParameters) {
	return new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.02, ...extra });
}

function addBox(
	parent: THREE.Object3D,
	w: number,
	h: number,
	d: number,
	x: number,
	y: number,
	z: number,
	material: THREE.Material,
) {
	const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
	mesh.position.set(x, y, z);
	parent.add(mesh);
	return mesh;
}

/** 双坡屋顶（沿 X 方向的人字顶，屋脊沿 Z 轴） */
function addGableRoof(
	parent: THREE.Object3D,
	width: number,
	depth: number,
	baseY: number,
	rise: number,
	roofColor: string,
	trimColor: string,
) {
	const slopeLen = Math.hypot(width / 2, rise);
	const angle = Math.atan2(rise, width / 2);
	const roofMat = mat(roofColor);
	const trimMat = mat(trimColor);
	for (const side of [-1, 1]) {
		const slope = addBox(
			parent,
			slopeLen + 0.04,
			0.05,
			depth + 0.08,
			(side * width) / 4,
			baseY + rise / 2,
			0,
			roofMat,
		);
		slope.rotation.z = -side * angle;
		// 屋檐压边
		const eave = addBox(parent, 0.045, 0.045, depth + 0.1, (side * (width + 0.06)) / 2, baseY + 0.01, 0, trimMat);
		eave.rotation.z = -side * angle * 0.2;
	}
	// 屋脊
	addBox(parent, 0.06, 0.06, depth + 0.1, 0, baseY + rise + 0.01, 0, trimMat);
}

function addWindow(parent: THREE.Object3D, x: number, y: number, z: number, size = 0.13, lit = false) {
	addBox(parent, size + 0.03, size + 0.03, 0.02, x, y, z, mat(PALETTE.frame));
	addBox(
		parent,
		size,
		size,
		0.03,
		x,
		y,
		z + 0.008,
		mat(lit ? PALETTE.glassGlow : PALETTE.glass, {
			emissive: lit ? new THREE.Color("#ffb84d") : new THREE.Color("#000000"),
			emissiveIntensity: lit ? 0.45 : 0,
		}),
	);
	// 窗棂
	addBox(parent, 0.015, size, 0.035, x, y, z + 0.012, mat(PALETTE.frame));
	addBox(parent, size, 0.015, 0.035, x, y, z + 0.012, mat(PALETTE.frame));
}

function addDoor(parent: THREE.Object3D, x: number, y: number, z: number, w = 0.15, h = 0.24) {
	addBox(parent, w, h, 0.03, x, y + h / 2, z, mat(PALETTE.wood));
	addBox(parent, 0.02, 0.02, 0.04, x + w * 0.28, y + h * 0.48, z + 0.01, mat("#f4c95d", { metalness: 0.35 }));
}

function addFlag(parent: THREE.Object3D, x: number, baseY: number, z: number, color: string, height = 0.38) {
	addBox(parent, 0.025, height, 0.025, x, baseY + height / 2, z, mat("#6b7280", { metalness: 0.3 }));
	const flag = addBox(parent, 0.2, 0.13, 0.015, x + 0.1, baseY + height - 0.08, z, mat(color));
	flag.rotation.y = 0.18;
}

function addBase(parent: THREE.Object3D, color: string, w = 0.84, d = 0.84) {
	addBox(parent, w, 0.07, d, 0, 0.035, 0, mat(color));
	addBox(parent, w + 0.04, 0.03, d + 0.04, 0, 0.015, 0, mat(PALETTE.stone));
}

/** 等级 0：空地 + 待建指示牌 */
function buildEmptyLot(group: THREE.Group, ownerColor: string) {
	addBox(group, 0.78, 0.06, 0.78, 0, 0.03, 0, mat(PALETTE.grass));
	addBox(group, 0.72, 0.015, 0.72, 0, 0.065, 0, mat(PALETTE.grassDark));
	// 边框：已购地皮显示主人颜色
	addBox(group, 0.82, 0.04, 0.06, 0, 0.02, 0.38, mat(ownerColor));
	addBox(group, 0.82, 0.04, 0.06, 0, 0.02, -0.38, mat(ownerColor));
	// 木牌
	addBox(group, 0.045, 0.3, 0.045, -0.18, 0.2, -0.1, mat(PALETTE.wood));
	const board = addBox(group, 0.32, 0.18, 0.03, -0.18, 0.34, -0.1, mat("#fff4d8"));
	board.rotation.z = 0.06;
	addBox(group, 0.22, 0.025, 0.035, -0.18, 0.36, -0.085, mat(ownerColor));
	// 小花点缀
	for (const [x, z, c] of [
		[0.22, 0.2, "#f6c85f"],
		[0.28, 0.13, "#ef7d8a"],
		[0.16, 0.26, "#ffffff"],
	] as const) {
		addBox(group, 0.045, 0.045, 0.045, x, 0.09, z, mat(c));
	}
	return 0.45;
}

/** 等级 1：单层小屋 */
function buildCottage(group: THREE.Group, ownerColor: string) {
	addBase(group, ownerColor, 0.8, 0.8);
	const bodyY = 0.07;
	const wallH = 0.36;
	addBox(group, 0.62, wallH, 0.56, 0, bodyY + wallH / 2, 0, mat(PALETTE.wall));
	// 主人配色墙裙 & 檐带
	addBox(group, 0.64, 0.075, 0.58, 0, bodyY + 0.038, 0, mat(ownerColor));
	addBox(group, 0.65, 0.05, 0.59, 0, bodyY + wallH - 0.02, 0, mat(ownerColor));
	// 双坡屋顶
	addGableRoof(group, 0.68, 0.62, bodyY + wallH, 0.22, PALETTE.roof, PALETTE.roofDark);
	// 烟囱
	addBox(group, 0.085, 0.2, 0.085, 0.2, bodyY + wallH + 0.2, -0.13, mat("#b98a6b"));
	// 门与窗
	addDoor(group, -0.12, bodyY, 0.285, 0.14, 0.23);
	addWindow(group, 0.14, bodyY + 0.21, 0.285, 0.12);
	addWindow(group, -0.315, bodyY + 0.21, 0.02, 0.11);
	addWindow(group, 0.315, bodyY + 0.21, 0.02, 0.11);
	return bodyY + wallH + 0.26;
}

/** 等级 2：带阳台的双层小楼 */
function buildVilla(group: THREE.Group, ownerColor: string) {
	addBase(group, ownerColor);
	// 一层
	addBox(group, 0.66, 0.38, 0.6, 0, 0.26, 0, mat(PALETTE.wall));
	addBox(group, 0.68, 0.08, 0.62, 0, 0.11, 0, mat(ownerColor));
	// 楼板 + 阳台
	addBox(group, 0.72, 0.05, 0.66, 0, 0.47, 0, mat(PALETTE.stone));
	addBox(group, 0.72, 0.04, 0.16, 0, 0.49, 0.37, mat(ownerColor));
	// 护栏
	for (const x of [-0.32, -0.1, 0.12, 0.32]) {
		addBox(group, 0.025, 0.11, 0.025, x, 0.56, 0.44, mat(PALETTE.frame));
	}
	addBox(group, 0.68, 0.025, 0.025, 0, 0.61, 0.44, mat(PALETTE.frame));
	// 二层
	addBox(group, 0.58, 0.34, 0.52, 0, 0.66, -0.02, mat(PALETTE.wallShade));
	addBox(group, 0.6, 0.055, 0.54, 0, 0.81, -0.02, mat(ownerColor));
	// 双坡屋顶
	addGableRoof(group, 0.66, 0.58, 0.83, 0.2, PALETTE.roofDark, PALETTE.roof);
	// 门窗
	addDoor(group, -0.15, 0.07, 0.305, 0.14, 0.23);
	addWindow(group, 0.15, 0.28, 0.305, 0.12);
	addWindow(group, -0.17, 0.66, 0.245, 0.12, true);
	addWindow(group, 0.17, 0.66, 0.245, 0.12, true);
	addFlag(group, 0.27, 1.0, -0.22, ownerColor, 0.34);
	return 1.26;
}

/** 等级 3+：多层公寓/酒店，每多一级加一层 */
function buildTower(group: THREE.Group, ownerColor: string, level: number) {
	addBase(group, ownerColor);
	const floors = Math.max(3, Math.min(level + 1, 7));
	const floorH = 0.3;
	let y = 0.07;
	for (let f = 0; f < floors; f++) {
		const shrink = f * 0.035;
		const w = Math.max(0.42, 0.66 - shrink);
		const d = Math.max(0.38, 0.58 - shrink);
		addBox(group, w, floorH, d, 0, y + floorH / 2, 0, mat(f % 2 === 0 ? PALETTE.wall : PALETTE.wallShade));
		// 每层主人配色的腰线
		addBox(group, w + 0.03, 0.045, d + 0.03, 0, y + floorH - 0.02, 0, mat(ownerColor));
		// 正面两扇亮灯窗 + 侧面窗
		const winSize = 0.1;
		addWindow(group, -w * 0.23, y + floorH * 0.52, d / 2 + 0.005, winSize, true);
		addWindow(group, w * 0.23, y + floorH * 0.52, d / 2 + 0.005, winSize, true);
		addWindow(group, -w / 2 - 0.005, y + floorH * 0.52, 0, winSize, true);
		addWindow(group, w / 2 + 0.005, y + floorH * 0.52, 0, winSize, true);
		if (f === 0) addDoor(group, 0, y, d / 2 + 0.01, 0.13, 0.21);
		y += floorH;
	}
	const topW = Math.max(0.42, 0.66 - (floors - 1) * 0.035);
	// 屋顶女儿墙 + 顶冠
	addBox(group, topW + 0.08, 0.05, topW + 0.08, 0, y + 0.025, 0, mat(PALETTE.roofDark));
	addBox(group, topW * 0.5, 0.09, topW * 0.5, 0, y + 0.095, 0, mat(ownerColor));
	// 金色屋顶星标
	addBox(group, 0.11, 0.11, 0.11, 0, y + 0.19, 0, mat("#f4c95d", { metalness: 0.3, roughness: 0.35 }));
	addFlag(group, topW * 0.35, y + 0.05, -topW * 0.3, ownerColor, 0.3);
	return y + 0.35;
}

export interface ProceduralBuildingResult {
	group: THREE.Group;
	/** 建筑顶部高度，用于把标签放在建筑上方 */
	height: number;
}

/** 创建指定等级的程序化 3D 建筑 */
export function createProceduralBuilding(level: number, ownerColor?: string): ProceduralBuildingResult {
	const safeColor = ownerColor && /^#[0-9a-fA-F]{6}$/.test(ownerColor) ? ownerColor : PALETTE.neutral;
	const group = new THREE.Group();
	let height: number;
	if (level <= 0) height = buildEmptyLot(group, safeColor);
	else if (level === 1) height = buildCottage(group, safeColor);
	else if (level === 2) height = buildVilla(group, safeColor);
	else height = buildTower(group, safeColor, level);

	group.traverse((obj) => {
		if (obj instanceof THREE.Mesh) {
			obj.castShadow = true;
			obj.receiveShadow = true;
		}
	});
	return { group, height };
}

/**
 * 判断地图是否使用的是内置默认房屋模型（房屋-lv0 / lv1 / lv2）。
 * 默认房屋模型外形非常接近，升级几乎看不出区别；此时改用程序化房屋增强表现。
 * 自定义地图如果提供了自己的多级建筑模型，仍然沿用地图作者的模型。
 */
export function isDefaultHouseModelSet(
	modelIdList: string[],
	getResourceName: (id: string) => string | undefined,
): boolean {
	let matched = 0;
	for (const id of modelIdList) {
		if (!id) continue;
		const name = getResourceName(id);
		if (name && /^房屋[\-_ ]?lv/i.test(name.trim())) matched++;
	}
	return matched >= 1;
}
