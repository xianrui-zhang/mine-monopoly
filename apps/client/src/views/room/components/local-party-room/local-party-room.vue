<script setup lang="ts">
import MapPreviewer from "../shared/map-previewer.vue";
import MyBankSettings from "../shared/mybank-settings.vue";
import RoomUserCard from "../shared/room-user-card.vue";
import FpDialog from "@src/components/utils/fp-dialog/fp-dialog.vue";
import ItemSelector from "@src/components/utils/item-selector/item-selector.vue";
import CustomForm from "@src/components/utils/custom-form/index.vue";
import FpErrorBoundary from "@src/components/utils/fp-error-boundary/index.vue";
import WrongBookDialog from "@src/components/common/wrong-book-dialog.vue";
import { FPMessage } from "@mine-monopoly/ui";
import router from "@src/router";
import { useLoading, useRoomInfo } from "@src/store";
import { getGameMapList } from "@src/utils/api/map";
import { getDisplayValueByFormSchema } from "@src/utils";
import { useMonopolyClient, type MonopolyClient } from "@src/core/monopoly-client/MonopolyClient";
import { useMapData } from "@src/store/game";
import { SaveManager, type SaveRecord } from "@src/core/save";
import type { FormSchema, GameMapInDb, GameSetting, RoleInRoom, UserInRoomInfo } from "@mine-monopoly/types";
import { computed, onMounted, ref, watch } from "vue";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import { faBookOpen } from "@fortawesome/free-solid-svg-icons";
import RolePreviewer from "../shared/role-previewer.vue";
import { vStagger } from "@src/directives";
import { getPlatformType } from "@src/utils/platform";
import { BUILTIN_MAPS, DEFAULT_BUILTIN_MAP, type BuiltinMapPreset } from "@src/utils/map-presets";

const MAX_PLAYERS = 6;
const supportsServerMaps = getPlatformType() === "electron" || getPlatformType() === "capacitor";
const roomInfoStore = useRoomInfo();
const saveManager = new SaveManager();
const socketClient: MonopolyClient = useMonopolyClient();

const localPlayers = computed(() => roomInfoStore.userList.filter((player) => !player.isAI && !player.isSpectator));
const aiPlayers = computed(() => roomInfoStore.userList.filter((player) => player.isAI));
const playerList = computed(() => [...localPlayers.value, ...aiPlayers.value]);
const ownerName = computed(() => "本地派对");
const currentMap = computed(() => roomInfoStore.mapInfo);
const roleList = computed(() => roomInfoStore.roleList);
const gameSettingForm = computed(() => roomInfoStore.gameSettingForm);
const gameSettingForShow = computed(() => roomInfoStore.gameSetting);
const gameSettingForForm = computed(() => {
	const values: Record<string, unknown> = {};
	for (const key in roomInfoStore.gameSetting) values[key] = roomInfoStore.gameSetting[key].value;
	return values;
});
const roomSlots = computed(() => {
	const slots: Array<
		{ type: "player"; user: UserInRoomInfo } | { type: "add-players" } | { type: "empty"; key: string }
	> = playerList.value.map((user) => ({ type: "player", user }));

	if (slots.length < MAX_PLAYERS) slots.push({ type: "add-players" });
	for (let i = slots.length; i < MAX_PLAYERS; i++) slots.push({ type: "empty", key: `empty-${i}` });
	return slots;
});
const canStart = computed(() => {
	const names = localPlayers.value.map((player) => player.username.trim());
	return (
		!currentMap.value ||
		!localPlayers.value.length ||
		playerList.value.length > MAX_PLAYERS ||
		localPlayers.value.some((player) => !roleList.value.some((role) => role.id === player.roleId)) ||
		names.some((name) => !name) ||
		new Set(names).size !== names.length ||
		useLoading().loading
	);
});

const mapList = ref<GameMapInDb[]>([]);
const mapSelectorVisible = ref(false);
const tempMapSelectedId = ref<string[]>([]);
const roleSelectorVisible = ref(false);
const tempRoleSelectedId = ref<string[]>([]);
const roleTargetUserId = ref("");
/** 角色详情弹窗（点角色卡右上角「？」查看完整技能） */
const roleDetailVisible = ref(false);
const roleDetailRole = ref<RoleInRoom | null>(null);
const roleDetailDescription = computed(() => {
	const role = roleDetailRole.value;
	if (!role) return "";
	return role.description.replace(/\\n/g, "\n");
});

function handleRoleDetail(role: RoleInRoom) {
	roleDetailRole.value = role;
	roleDetailVisible.value = true;
}
const gameSettingFormVisible = ref(false);
const builtinMapVisible = ref(false);
/** 面向小朋友的本局目标说明 */
const roomGoalText = computed(() => {
	const target = roomInfoStore.gameSetting?.targetMoney?.value;
	if (typeof target === "number" && target > 0) return `本局目标：先赚到 ${target} 元，或让其他玩家全部出局`;
	return "本局目标：让其他玩家全部出局";
});
const saveDialogVisible = ref(false);
const wrongBookVisible = ref(false);
const saveRecords = ref<SaveRecord[]>([]);
const switchingMap = ref(false);

/** 选角目标以外玩家已占用的角色（角色 id -> 占用者昵称），用于禁用重复选择 */
const roleOccupants = computed(() => {
	const occupants: Record<string, string> = {};
	for (const user of roomInfoStore.userList) {
		if (!user.roleId || user.isSpectator || user.userId === roleTargetUserId.value) continue;
		occupants[user.roleId] = user.username;
	}
	return occupants;
});
const rolePickerList = computed(() =>
	roleList.value.map((role) => {
		const occupantName = roleOccupants.value[role.id] || "";
		return { ...role, occupantName, disabled: Boolean(occupantName) };
	}),
);

const MAP_CACHE_NAME = "mine-monopoly-default-map";

/** 当前已加载的地图是否与某个内置地图预设对应 */
function isActiveBuiltinMap(preset: BuiltinMapPreset) {
	return currentMap.value?.name === preset.name;
}

async function loadMapFile(url: string) {
	let cache: Cache | undefined;
	try {
		cache = await caches.open(MAP_CACHE_NAME);
	} catch {
		// 缓存不可用时仍然允许下载地图。
	}
	const cachedResponse = await cache?.match(url).catch(() => undefined);
	const response = cachedResponse ?? await fetch(url);
	const cacheResponse = !cachedResponse && cache ? response.clone() : undefined;
	if (!response.ok) throw new Error(`读取地图失败 (HTTP ${response.status})`);
	return {
		data: new Uint8Array(await response.arrayBuffer()),
		async persist() {
			if (cacheResponse) await cache?.put(url, cacheResponse).catch(() => undefined);
		},
	};
}

onMounted(async () => {
	if (roomInfoStore.mapId) return;

	const preset = DEFAULT_BUILTIN_MAP;
	if (!preset) {
		FPMessage({ type: "error", message: "未找到内置地图，请先导入本地地图" });
		return;
	}

	useLoading().showLoading(`正在加载${preset.name}...`);
	try {
		const file = await loadMapFile(preset.url);
		const success = await applyMapChange(
			{ from: "custom", data: file.data, fileName: preset.fileName },
			`正在加载${preset.name}...`,
		);
		if (success) await file.persist();
	} catch (error) {
		FPMessage({ type: "error", message: `${preset.name}加载失败: ${error instanceof Error ? error.message : "未知错误"}` });
	} finally {
		useLoading().hideLoading();
	}
});

watch(
	() => roomInfoStore.mapId,
	() => {
		tempMapSelectedId.value = roomInfoStore.mapId ? [roomInfoStore.mapId] : [];
		void checkSaves();
	},
	{ immediate: true },
);

function notifyResult(result: { success: boolean; error?: string }, fallback: string) {
	if (!result.success) FPMessage({ type: "error", message: result.error || fallback });
}

function handleLeaveRoom() {
	socketClient.destory();
	void router.replace({ name: "room-router" });
}

async function handleAddLocalPlayer() {
	notifyResult(await socketClient.addLocalPartyPlayer(), "添加本地玩家失败");
}

function handleAddAIPlayer() {
	notifyResult(socketClient.addAIPlayer(), "添加 AI 玩家失败");
}

function handleSelectRole(targetUser?: UserInRoomInfo) {
	if (!targetUser) return;
	roleTargetUserId.value = targetUser.userId;
	tempRoleSelectedId.value = targetUser.roleId ? [targetUser.roleId] : [];
	roleSelectorVisible.value = true;
}

function handleChangeRole() {
	const roleId = tempRoleSelectedId.value[0];
	if (!roleId || !roleTargetUserId.value) return;
	const result = socketClient.changeRoleForUser(roleTargetUserId.value, roleId);
	if (result.success) roleSelectorVisible.value = false;
	else notifyResult(result, "修改角色失败");
}

async function handleSelectMap() {
	try {
		useLoading().showLoading("地图列表加载中...");
		const { gameMapList } = await getGameMapList(1, 1000);
		mapList.value = gameMapList;
		mapSelectorVisible.value = true;
	} catch {
		FPMessage({ type: "error", message: "加载地图列表失败" });
	} finally {
		useLoading().hideLoading();
	}
}

async function applyMapChange(mapInfo: Parameters<MonopolyClient["changeGameMap"]>[0], loadingText: string) {
	useLoading().showLoading(loadingText);
	try {
		const result = await socketClient.changeGameMap(mapInfo);
		if (result.success) mapSelectorVisible.value = false;
		else notifyResult(result, "地图加载失败");
		return result.success;
	} catch (error) {
		FPMessage({ type: "error", message: `地图加载失败: ${error instanceof Error ? error.message : "未知错误"}` });
	} finally {
		useLoading().hideLoading();
	}
}

async function handleChangeMap() {
	const mapId = tempMapSelectedId.value[0];
	if (!mapId || mapId === currentMap.value?.id) return;
	await applyMapChange({ from: "server", data: mapId }, "地图加载中...");
}

async function handleLoadBuiltinMap(preset: BuiltinMapPreset) {
	if (switchingMap.value) return;
	if (isActiveBuiltinMap(preset)) return;
	switchingMap.value = true;
	useLoading().showLoading(`正在加载${preset.name}...`);
	try {
		const file = await loadMapFile(preset.url);
		const success = await applyMapChange(
			{ from: "custom", data: file.data, fileName: preset.fileName },
			`正在加载${preset.name}...`,
		);
		if (success) {
			builtinMapVisible.value = false;
			await file.persist();
		}
	} catch (error) {
		FPMessage({ type: "error", message: `${preset.name}加载失败: ${error instanceof Error ? error.message : "未知错误"}` });
	} finally {
		useLoading().hideLoading();
		switchingMap.value = false;
	}
}

async function handleUploadMap() {
	builtinMapVisible.value = false;
	if (window.platformAPI?.importLocalMap && window.platformAPI.findLocalMapByHash) {
		const imported = await window.platformAPI.importLocalMap();
		if (imported.status === "failed") {
			if (imported.message !== "已取消导入") FPMessage({ type: "error", message: imported.message || "导入地图失败" });
			return;
		}
		if (!imported.sha256 || !imported.fileName || !imported.size) {
			FPMessage({ type: "error", message: "导入地图缺少校验信息" });
			return;
		}
		const local = await window.platformAPI.findLocalMapByHash({ sha256: imported.sha256, size: imported.size });
		if (!local.found || !local.data) {
			FPMessage({ type: "error", message: "导入后的地图无法读取" });
			return;
		}
		await applyMapChange(
			{ from: "custom", data: new Uint8Array(local.data), fileName: imported.fileName },
			"正在加载本地地图...",
		);
		return;
	}

	const selected = await new Promise<{ data: ArrayBuffer; fileName: string } | null>((resolve) => {
		const input = document.createElement("input");
		input.type = "file";
		input.accept = ".fpmap,.mmmap";
		input.onchange = async (event) => {
			const file = (event.target as HTMLInputElement).files?.[0];
			resolve(file ? { data: await file.arrayBuffer(), fileName: file.name } : null);
		};
		input.addEventListener("cancel", () => resolve(null));
		input.click();
	});
	if (!selected) return;
	await applyMapChange(
		{ from: "custom", data: new Uint8Array(selected.data), fileName: selected.fileName },
		"正在加载本地地图...",
	);
}

function handleGameSettingChange(gameSetting: Record<string, { field: FormSchema; value: unknown }>) {
	const result: GameSetting = {};
	for (const key in gameSetting) {
		const item = gameSetting[key];
		result[key] = {
			label: item.field.label,
			value: item.value as never,
			displayValue: getDisplayValueByFormSchema(item.field, item.value),
		};
	}
	socketClient.changeGameSetting(result);
	gameSettingFormVisible.value = false;
}

async function checkSaves() {
	if (!currentMap.value) {
		saveRecords.value = [];
		return;
	}

	const version = useMapData().info?.version ?? "0.0.0";
	saveRecords.value = await saveManager.listByMap(roomInfoStore.mapId, version);
	saveRecords.value.sort((a, b) => b.saveTime - a.saveTime);
}

async function handleLoadSave(record: SaveRecord, usePrevious = false) {
	saveDialogVisible.value = false;
	useLoading().showLoading("正在加载存档...");
	try {
		const result = await socketClient.loadSave(record, usePrevious);
		if (!result.success) notifyResult(result, "加载存档失败");
	} catch (error) {
		FPMessage({ type: "error", message: `加载存档失败: ${error instanceof Error ? error.message : "未知错误"}` });
	} finally {
		useLoading().hideLoading();
	}
}

async function handleDeleteSave(record: SaveRecord) {
	try {
		await saveManager.delete(record.id);
		saveRecords.value = saveRecords.value.filter((item) => item.id !== record.id);
		FPMessage({ type: "success", message: "存档已删除" });
	} catch (error) {
		FPMessage({ type: "error", message: `删除存档失败: ${error instanceof Error ? error.message : "未知错误"}` });
	}
}

function handleGameStart() {
	if (canStart.value) {
		FPMessage({ type: "warning", message: "请确认已选择地图和每位本地玩家的角色，且昵称均非空且不重复" });
		return;
	}
	socketClient.startGame();
}
</script>

<template>
	<FpErrorBoundary>
		<div class="room-page" v-stagger.sound>
			<div class="left-container">
				<div v-stagger="300" class="left-inner">
					<div class="room-topbar">
						<button class="leave-room-button btn-small" @click="handleLeaveRoom">退出房间</button>
						<div class="room-name">
							<span>{{ ownerName }}</span>
						</div>
					</div>

					<div class="map-preview-inroom">
						<div class="map-cover-container">
							<MapPreviewer class="map-previewer" v-if="currentMap" :map="currentMap" :hide-meta="true" />
							<span v-else>上传地图 & 选择官方地图</span>
						</div>
						<div class="select-map-button">
							<button type="button" class="more-button" title="选择内置地图 / 导入本地地图" :disabled="switchingMap" @click="builtinMapVisible = true">
								地图列表（{{ BUILTIN_MAPS.length }}）
							</button>
							<button :class="{ nomap: !Boolean(roomInfoStore.mapId) }" v-if="supportsServerMaps" @click="handleSelectMap">选择地图</button>
						</div>
					</div>

					<MyBankSettings />
					<button type="button" class="wrong-book-entry btn-small" @click="wrongBookVisible = true">
						<FontAwesomeIcon :icon="faBookOpen" /> 错题本
					</button>

					<div class="game-setting">
						<div class="game-goal">🎯 {{ roomGoalText }}</div>
						<button class="game-setting-button btn-small" v-if="currentMap" @click="gameSettingFormVisible = true">
							修改地图参数
						</button>
						<div class="game-setting-list">
							<div class="game-setting-item" v-for="(setting, key) in gameSettingForShow" :key="key">
								<span class="label">{{ setting.label }}</span>
								<span class="value">{{ setting.displayValue }}</span>
							</div>
						</div>
					</div>

					<div class="room-footbar">
						<div v-if="saveRecords.length > 0" class="footbar-row">
							<button class="load-save-button btn-small footbar-btn-load" @click="saveDialogVisible = true">
								<FontAwesomeIcon style="font-size: 0.9rem; margin-right: 0.3rem" icon="clock-rotate-left" />
								读取存档
							</button>
							<button :disabled="canStart" class="ready-button footbar-btn-start" @click="handleGameStart">
								{{ currentMap ? "开始游戏" : "先选择地图吧" }}
							</button>
						</div>
						<div v-else class="footbar-row">
							<button :disabled="canStart" class="ready-button footbar-btn-start" @click="handleGameStart">
								{{ currentMap ? "开始游戏" : "先选择地图吧" }}
							</button>
						</div>
					</div>
				</div>
			</div>

			<div class="right-container">
				<div class="player-list-container" v-stagger="350">
					<template
						v-for="slot in roomSlots"
						:key="slot.type === 'player' ? slot.user.userId : slot.type === 'empty' ? slot.key : slot.type"
					>
						<RoomUserCard v-if="slot.type === 'player'" :user="slot.user" local-party @role-select="handleSelectRole" />
						<RoomUserCard
							v-else-if="slot.type === 'add-players'"
							:user="undefined"
							:local-party-add-actions="true"
							@add-local-player="handleAddLocalPlayer"
							@add-ai="handleAddAIPlayer"
						/>
						<RoomUserCard v-else :user="undefined" />
					</template>
				</div>
			</div>
		</div>

		<WrongBookDialog v-model:visible="wrongBookVisible" />
		<FpDialog v-model:visible="builtinMapVisible" :hidden-footer="true" :style="{ width: '34rem', maxWidth: '92vw' }">
			<template #title>选择地图（共 {{ BUILTIN_MAPS.length }} 张内置地图）</template>
			<template #default>
				<div class="builtin-map-list">
					<button
						v-for="preset in BUILTIN_MAPS"
						:key="preset.fileName"
						type="button"
						class="builtin-map-item"
						:class="{ active: isActiveBuiltinMap(preset) }"
						:disabled="switchingMap"
						@click="handleLoadBuiltinMap(preset)"
					>
						<span class="builtin-map-name">{{ preset.name }}</span>
						<span class="builtin-map-tip">{{ isActiveBuiltinMap(preset) ? "当前使用" : "点击加载" }}</span>
					</button>
					<div class="builtin-map-footer">
						<button type="button" class="btn-small" @click="handleUploadMap">导入本地地图（.fpmap / .mmmap）</button>
					</div>
				</div>
			</template>
		</FpDialog>
		<FpDialog v-model:visible="gameSettingFormVisible" :hidden-footer="true">
			<template #title>修改地图参数</template>
			<template #default>
				<CustomForm
					:key="roomInfoStore.mapId"
					:initial-data="gameSettingForForm"
					@submit="handleGameSettingChange"
					:schema="gameSettingForm"
					:submit-text="'保存地图参数'"
				/>
			</template>
		</FpDialog>
		<FpDialog @submit="handleChangeRole" v-model:visible="roleSelectorVisible" :style="{ width: '54rem', maxWidth: '96vw' }">
			<template #title>选择角色 · 点卡片选中，点「？」看完整技能</template>
			<template #default>
				<div class="role-picker-wrap">
					<div class="role-picker-scroll">
						<ItemSelector
							:column="3"
							:multiple="false"
							:item-list="rolePickerList"
							key-name="id"
							v-model:selected-key="tempRoleSelectedId"
						>
							<template #item="role">
								<div class="role-option" :class="{ 'is-occupied': role.disabled }">
									<RolePreviewer :role="role" @show-detail="handleRoleDetail" />
									<div v-if="role.occupantName" class="role-occupied-tag">已被 {{ role.occupantName }} 选择</div>
								</div>
							</template>
						</ItemSelector>
					</div>
					<div class="role-picker-hint">👆 上下滑动查看更多角色，点卡片右上角「？」看完整技能与起点奖励</div>
				</div>
			</template>
		</FpDialog>
		<FpDialog
			v-model:visible="roleDetailVisible"
			title="角色技能"
			confirm-text="知道啦"
			:style="{ width: '34rem', maxWidth: '92vw' }"
			@submit="roleDetailVisible = false"
		>
			<div v-if="roleDetailRole" class="role-detail">
				<img class="role-detail-img" :src="roleDetailRole.imageUrl" />
				<div class="role-detail-info">
					<div class="role-detail-name" :style="{ backgroundColor: roleDetailRole.color }">{{ roleDetailRole.name }}</div>
					<div class="role-detail-desc">{{ roleDetailDescription }}</div>
				</div>
			</div>
		</FpDialog>
		<FpDialog @submit="handleChangeMap" v-model:visible="mapSelectorVisible">
			<template #title>选择地图 (点击想玩的地图然后确认)</template>
			<template #default>
				<ItemSelector
					:column="3"
					:multiple="false"
					:item-list="mapList"
					key-name="id"
					v-model:selected-key="tempMapSelectedId"
				>
					<template #item="map">
						<MapPreviewer style="width: 23rem; height: 14rem" :map="map" />
					</template>
				</ItemSelector>
			</template>
		</FpDialog>
		<FpDialog
			v-model:visible="saveDialogVisible"
			title="读取存档"
			@submit="saveDialogVisible = false"
			@cancel="saveDialogVisible = false"
		>
			<div class="save-list">
				<div v-for="record in saveRecords" :key="record.id" class="save-item">
					<div class="save-item-header">
						<div class="save-map-name">{{ record.mapName }}</div>
						<div class="save-round-badge">回合 {{ record.round }}</div>
					</div>
					<div class="save-item-body">
						<div class="save-meta">
							<span class="save-players">
								<FontAwesomeIcon style="font-size: 0.8rem; margin-right: 0.25rem" icon="users" />
								{{ record.playerNames.join(", ") }}
							</span>
							<span class="save-time">
								<FontAwesomeIcon style="font-size: 0.8rem; margin-right: 0.25rem" icon="clock" />
								{{ new Date(record.saveTime).toLocaleString() }}
							</span>
						</div>
						<div class="save-actions">
							<button class="btn-small save-load-btn" @click="handleLoadSave(record, false)">
								<FontAwesomeIcon style="font-size: 0.8rem; margin-right: 0.25rem" icon="play" />
								读取
							</button>
							<button class="btn-small btn-red" @click="handleDeleteSave(record)">
								<FontAwesomeIcon style="font-size: 0.8rem; margin-right: 0.25rem" icon="trash-can" />
								删除
							</button>
						</div>
					</div>
				</div>
				<div v-if="saveRecords.length === 0" class="save-empty">
					<FontAwesomeIcon style="font-size: 1.5rem; margin-bottom: 0.5rem" icon="box-open" />
					<span>没有找到存档</span>
				</div>
			</div>
		</FpDialog>
	</FpErrorBoundary>
</template>

<style lang="scss" scoped>
@use "../shared/room-lobby.scss";

.role-option {
	position: relative;

	&.is-occupied {
		opacity: 0.8;
	}

	.role-occupied-tag {
		position: absolute;
		left: 50%;
		bottom: 0.6rem;
		transform: translateX(-50%);
		padding: 0.25rem 0.7rem;
		border-radius: 999px;
		background: rgba(185, 28, 28, 0.92);
		color: #fff;
		font-size: 0.85rem;
		font-weight: 700;
		white-space: nowrap;
		z-index: 110;
		box-shadow: 0 0.2rem 0.5rem rgba(0, 0, 0, 0.3);
	}
}

.role-picker-wrap {
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
}

.role-picker-scroll {
	max-height: 58vh;
	overflow-y: auto;
	padding: 0.15rem 0.4rem 0.4rem;
	box-sizing: border-box;

	:deep(.role-preview) {
		width: 15.2rem;
		height: 19.4rem;
	}

	:deep(.item-selector) {
		gap: 0.9rem;
		padding: 0.4rem;
	}

	:deep(.items) {
		padding: 0.35rem;
	}

	:deep(.role-summary) {
		margin: 0.3rem 0.4rem;
		padding: 0.35rem 0.42rem;
		gap: 0.18rem;
	}

	:deep(.summary-line) {
		font-size: 0.76rem !important;
	}

	:deep(.role-detail-btn) {
		width: 1.95rem;
		height: 1.95rem;
		font-size: 0.95rem;
	}
}

.role-picker-hint {
	text-align: center;
	font-size: 0.86rem;
	font-weight: 600;
	color: #8a6a3a;
}

.role-detail {
	display: flex;
	align-items: flex-start;
	gap: 0.9rem;
	padding: 0.2rem 0.1rem;
}

.role-detail-img {
	flex: 0 0 auto;
	width: 8.5rem;
	height: 10rem;
	object-fit: contain;
	background: #f3f4f6;
	border-radius: 0.8rem;
	padding: 0.4rem;
	box-sizing: border-box;
}

.role-detail-info {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
}

.role-detail-name {
	width: max-content;
	padding: 0.4rem 0.9rem;
	border-radius: 0.55rem;
	color: #fff;
	font-weight: 800;
	font-size: 1.15rem;
}

.role-detail-desc {
	font-size: 1.02rem;
	line-height: 1.65;
	color: #374151;
	white-space: pre-wrap;
}

.builtin-map-list {
	display: flex;
	flex-direction: column;
	gap: 0.6rem;
}

.builtin-map-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.8rem;
	width: 100%;
	padding: 0.85rem 1rem;
	border: 0.12rem solid var(--fp-color-border-lighter);
	border-radius: 0.8rem;
	background-color: #fff;
	color: var(--fp-color-text-regular);
	font-size: 1.05rem;
	font-weight: 700;
	cursor: pointer;
	transition:
		border-color 0.15s,
		background-color 0.15s,
		transform 0.15s;

	&:hover:not(:disabled) {
		border-color: var(--fp-color-primary);
		transform: translateY(-0.08rem);
	}

	&.active {
		border-color: var(--fp-color-primary);
		background-color: rgba(76, 175, 80, 0.1);
	}

	&:disabled {
		cursor: progress;
		opacity: 0.7;
	}

	.builtin-map-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.builtin-map-tip {
		flex-shrink: 0;
		padding: 0.2rem 0.6rem;
		border-radius: 0.5rem;
		font-size: 0.78rem;
		font-weight: 600;
	}

	&.active .builtin-map-tip {
		background-color: var(--fp-color-primary);
		color: #fff;
	}

	&:not(.active) .builtin-map-tip {
		background-color: var(--fp-color-bg-disable);
		color: var(--fp-color-text-secondary);
	}
}

.builtin-map-footer {
	display: flex;
	justify-content: center;
	padding-top: 0.3rem;
}
</style>
