<script setup lang="ts">
import { computed } from "vue";
import { useRoomInfo } from "@src/store";
import { useGameData } from "@src/store/game";
import { useLocalParty } from "@src/store/local-party";

const roomInfoStore = useRoomInfo();
const gameData = useGameData();
const localPartyStore = useLocalParty();

/** 胜利目标金额（地图参数 targetMoney，优先以当前地图设置为准） */
const targetMoney = computed(() => {
	const raw = roomInfoStore.gameSetting?.targetMoney?.value;
	const value = Number(raw);
	return Number.isFinite(value) && value > 0 ? value : 0;
});

/** 当前回合玩家（本地派对共享设备时显示当前操作者） */
const activePlayer = computed(() => {
	const players = gameData.players || [];
	const activeId =
		(localPartyStore.isActive ? localPartyStore.activePlayerId : "") || gameData.currentPlayerIdInRound;
	return players.find((player) => player.id === activeId) || players[0] || null;
});

const playerName = computed(() => activePlayer.value?.user?.username || "");
const money = computed(() => activePlayer.value?.money ?? 0);
const progressPercent = computed(() => {
	if (!targetMoney.value || !activePlayer.value) return 0;
	return Math.max(0, Math.min(100, Math.round((money.value / targetMoney.value) * 100)));
});
const reachedGoal = computed(() => targetMoney.value > 0 && money.value >= targetMoney.value);
</script>

<template>
	<div v-if="activePlayer" class="goal-progress" :class="{ 'is-reached': reachedGoal }">
		<template v-if="targetMoney > 0">
			<div class="goal-row">
				<span class="goal-label">🎯 小目标：先赚到 {{ targetMoney }} 元</span>
				<span class="goal-player">{{ playerName }} {{ money }} 元</span>
			</div>
			<div class="goal-bar-wrap">
				<div class="goal-bar">
					<div class="goal-fill" :style="{ width: progressPercent + '%' }"></div>
				</div>
				<span class="goal-pct">{{ reachedGoal ? "🏆 达成！" : progressPercent + "%" }}</span>
			</div>
		</template>
		<template v-else>
			<div class="goal-row">
				<span class="goal-label">🎯 小目标：让其他玩家全部出局</span>
			</div>
		</template>
	</div>
</template>

<style lang="scss" scoped>
.goal-progress {
	position: absolute;
	left: 50%;
	bottom: 2.35rem;
	transform: translateX(-50%);
	width: min(25rem, 48vw);
	z-index: var(--z-ui);
	pointer-events: none;
	user-select: none;
	background: rgba(255, 251, 235, 0.94);
	border: 0.1rem solid rgba(180, 83, 9, 0.35);
	border-radius: 0.8rem;
	padding: 0.35rem 0.65rem 0.45rem;
	box-shadow: var(--fp-shadow-md);
	box-sizing: border-box;
	color: #6b4e1f;

	&.is-reached {
		background: linear-gradient(135deg, #fef3c7, #fde68a);
		border-color: #f59e0b;
	}
}

.goal-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	font-size: 0.95rem;
	font-weight: 700;
	line-height: 1.35;

	.goal-label {
		color: #92400e;
		white-space: nowrap;
	}

	.goal-player {
		color: #374151;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
}

.goal-bar-wrap {
	display: flex;
	align-items: center;
	gap: 0.45rem;
	margin-top: 0.25rem;
}

.goal-bar {
	flex: 1;
	height: 0.6rem;
	border-radius: 999px;
	background: rgba(180, 83, 9, 0.18);
	overflow: hidden;
}

.goal-fill {
	height: 100%;
	border-radius: 999px;
	background: linear-gradient(90deg, #f59e0b, #fbbf24);
	transition: width 0.3s ease;
}

.goal-pct {
	flex: 0 0 auto;
	min-width: 2.6rem;
	text-align: right;
	font-size: 0.86rem;
	font-weight: 800;
	color: #b45309;
}
</style>
