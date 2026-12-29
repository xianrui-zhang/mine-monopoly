<script setup lang="ts">
import { computed, ref, toRaw } from "vue";
import { useGameData } from "@src/store/game";
import { getCurrentClientPlayerId, useLocalParty } from "@src/store/local-party";
import { TargetSelectType, type FortuneItemInfo } from "@mine-monopoly/types";
import { FPMessage } from "@mine-monopoly/ui";
import { showTargetSelector } from "@src/components/common/target-seletor";
import { useMonopolyClient } from "@src/core/monopoly-client/MonopolyClient";

const gameInfoStore = useGameData();
const localPartyStore = useLocalParty();

const me = computed(() => gameInfoStore.players.find((player) => player.id === getCurrentClientPlayerId()));
const items = computed(() => me.value?.fortuneItems || []);
/** 是否轮到当前操作者：道具卡在自己的回合内随时可用（掷骰前/掷骰后均可，遥控骰子除外） */
const canUse = computed(() => {
	if (localPartyStore.isActive) {
		return Boolean(localPartyStore.activePlayerId) && localPartyStore.activePlayerId === localPartyStore.currentTurnPlayerId;
	}
	const currentPlayer = me.value;
	return currentPlayer ? gameInfoStore.currentPlayerIdInRound === currentPlayer.id : false;
});

// 遥控骰子点数选择弹窗
const dicePickerItem = ref<FortuneItemInfo | null>(null);
const diceTotalOptions = computed(() => {
	const dices = me.value?.dices || [];
	const faces = dices.map((d) =>
		Array.isArray(d.diceValues) && d.diceValues.length > 0 ? d.diceValues : [1, 2, 3, 4, 5, 6],
	);
	if (faces.length === 0) return [1, 2, 3, 4, 5, 6];
	let sums = new Set<number>([0]);
	for (const face of faces) {
		const next = new Set<number>();
		for (const s of sums) for (const v of face) next.add(s + v);
		sums = next;
	}
	return Array.from(sums).sort((a, b) => a - b);
});

function sendUse(item: FortuneItemInfo, targetId?: string, value?: number) {
	useMonopolyClient().useFortuneItem(item.id, targetId, value);
}

function handleItemClick(item: FortuneItemInfo) {
	if (!canUse.value) return;
	if (item.targetType === "dice") {
		dicePickerItem.value = item;
		return;
	}
	if (item.targetType === "player") {
		showTargetSelector(TargetSelectType.ToOtherPlayer, {
			title: `使用道具: “${item.name}”`,
			confirmText: "使用",
			cancelText: "取消",
		})
			.then((target) => {
				if (target && target.length > 0) {
					sendUse(item, Array.from(toRaw(target))[0]);
				}
			})
			.catch(() => {});
		return;
	}
	if (item.targetType === "anyPlayer") {
		showTargetSelector(TargetSelectType.ToPlayer, {
			title: `使用道具: “${item.name}”`,
			confirmText: "使用",
			cancelText: "取消",
		})
			.then((target) => {
				if (target && target.length > 0) {
					sendUse(item, Array.from(toRaw(target))[0]);
				}
			})
			.catch(() => {});
		return;
	}
	if (item.targetType === "property") {
		const myId = me.value?.id;
		const opponentPropertyIds = gameInfoStore.properties
			.filter((p) => p.owner && p.owner.userId !== myId)
			.map((p) => p.id);
		if (opponentPropertyIds.length === 0) {
			FPMessage({ type: "info", message: "当前没有对手的地皮可选择" });
			return;
		}
		if (item.itemId === "swap_land" && (!me.value?.properties || me.value.properties.length === 0)) {
			FPMessage({ type: "warning", message: "你还没有地皮，无法使用换地卡" });
			return;
		}
		showTargetSelector(TargetSelectType.ToProperty, {
			title: `使用道具: “${item.name}”`,
			confirmText: "使用",
			cancelText: "取消",
			filterIds: opponentPropertyIds,
		})
			.then((target) => {
				if (target && target.length > 0) {
					sendUse(item, Array.from(toRaw(target))[0]);
				}
			})
			.catch(() => {});
		return;
	}
	sendUse(item);
}

function handlePickDiceTotal(value: number) {
	const item = dicePickerItem.value;
	if (!item) return;
	dicePickerItem.value = null;
	sendUse(item, undefined, value);
}
</script>

<template>
	<div v-if="items.length > 0" class="fortune-item-bar" :class="{ 'is-usable': canUse }">
		<div class="fortune-item-title">
			🎒 道具卡 <span class="fortune-item-tip">{{ canUse ? "轮到你啦，点击使用" : "轮到你时可用" }}</span>
		</div>
		<div class="fortune-item-list">
			<button
				v-for="item in items"
				:key="item.id"
				type="button"
				class="fortune-item-card"
				:class="{ 'is-disabled': !canUse }"
				:style="{ '--item-color': item.color, '--item-accent': item.accent }"
				:title="`${item.name}：${item.effectText}`"
				:disabled="!canUse"
				@click="handleItemClick(item)"
			>
				<span class="fortune-item-emoji">{{ item.emoji }}</span>
				<span class="fortune-item-name">{{ item.name }}</span>
			</button>
		</div>

	</div>
	<teleport to="body">
		<div v-if="dicePickerItem" class="dice-picker-overlay" @click.self="dicePickerItem = null">
			<div class="dice-picker-card">
				<div class="dice-picker-title">🎲 遥控骰子 · 选择本次总点数</div>
				<div class="dice-picker-grid">
					<button
						v-for="n in diceTotalOptions"
						:key="n"
						type="button"
						class="dice-picker-btn"
						@click="handlePickDiceTotal(n)"
					>
						{{ n }}
					</button>
				</div>
				<button type="button" class="dice-picker-cancel" @click="dicePickerItem = null">取消</button>
			</div>
		</div>
	</teleport>
</template>

<style lang="scss" scoped>
.fortune-item-bar {
	position: absolute;
	left: 1rem;
	bottom: 1.2rem;
	z-index: var(--z-ui);
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
	pointer-events: none;
}

.fortune-item-title {
	pointer-events: auto;
	font-size: 0.8rem;
	font-weight: 700;
	color: #fff;
	text-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.55);
	display: flex;
	align-items: center;
	gap: 0.35rem;
}

.fortune-item-bar.is-usable {
	.fortune-item-title {
		color: #fef08a;
	}

	.fortune-item-tip {
		color: #fff;
		opacity: 1;
	}

	.fortune-item-card:not(:disabled) {
		animation: fortune-item-pulse 1.6s ease-in-out infinite;
	}
}

@keyframes fortune-item-pulse {
	50% {
		box-shadow:
			0 0.25rem 0.6rem rgba(15, 23, 42, 0.35),
			0 0 0.7rem rgba(255, 215, 0, 0.85);
	}
}

.fortune-item-tip {
	font-weight: 400;
	font-size: 0.7rem;
	opacity: 0.85;
}

.fortune-item-list {
	display: flex;
	gap: 0.45rem;
	pointer-events: auto;
}

.fortune-item-card {
	width: 4.6rem;
	padding: 0.4rem 0.3rem 0.35rem;
	border-radius: 0.65rem;
	border: 0.14rem solid var(--item-color);
	background: linear-gradient(160deg, var(--item-accent), #ffffff 65%, var(--item-color));
	box-shadow: 0 0.25rem 0.6rem rgba(15, 23, 42, 0.35);
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.1rem;
	cursor: pointer;
	transition: transform 0.15s ease, box-shadow 0.15s ease;

	&:not(:disabled):hover {
		transform: translateY(-0.2rem) scale(1.04);
		box-shadow: 0 0.45rem 0.9rem rgba(15, 23, 42, 0.45);
	}

	&.is-disabled {
		opacity: 0.55;
		cursor: not-allowed;
		filter: grayscale(0.3);
	}

	.fortune-item-emoji {
		font-size: 1.55rem;
		line-height: 1.15;
	}

	.fortune-item-name {
		font-size: 0.7rem;
		font-weight: 700;
		color: #1f2937;
		line-height: 1.2;
		text-align: center;
	}
}

.dice-picker-overlay {
	position: fixed;
	inset: 0;
	z-index: 9600;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(15, 23, 42, 0.5);
	pointer-events: auto;
}

.dice-picker-card {
	background: #fffdf5;
	border: 0.2rem solid #2563eb;
	border-radius: 1rem;
	padding: 1rem 1.1rem 0.9rem;
	min-width: 18rem;
	text-align: center;
	box-shadow: 0 1rem 2.2rem rgba(15, 23, 42, 0.4);
}

.dice-picker-title {
	font-size: 1rem;
	font-weight: 800;
	color: #1e40af;
	margin-bottom: 0.7rem;
}

.dice-picker-grid {
	display: grid;
	grid-template-columns: repeat(4, 1fr);
	gap: 0.45rem;
}

.dice-picker-btn {
	padding: 0.45rem 0;
	font-size: 1.1rem;
	font-weight: 800;
	color: #1e3a8a;
	background: #dbeafe;
	border: 0.1rem solid #93c5fd;
	border-radius: 0.55rem;
	cursor: pointer;
	transition: transform 0.12s ease, background 0.12s ease;

	&:hover {
		background: #2563eb;
		color: #fff;
		transform: scale(1.06);
	}
}

.dice-picker-cancel {
	margin-top: 0.7rem;
	padding: 0.25rem 1.1rem;
	font-size: 0.85rem;
	color: #4b5563;
	background: #e5e7eb;
	border: none;
	border-radius: 0.5rem;
	cursor: pointer;
}
</style>
