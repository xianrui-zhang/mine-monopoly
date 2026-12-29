<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useLocalParty } from "@src/store/local-party";
import { useGameData } from "@src/store/game";

const props = defineProps<{ visible: boolean; playerName: string }>();
const emit = defineEmits<{ continue: [] }>();

const localPartyStore = useLocalParty();
const gameDataStore = useGameData();
const turnPlayer = computed(() =>
	gameDataStore.players.find((player) => player.id === localPartyStore.currentTurnPlayerId),
);
/** 即将行动的玩家手里有道具卡 / 机会卡时，在回合开始提示可以先使用 */
const hasCards = computed(() => {
	const player = turnPlayer.value;
	if (!player) return false;
	return (player.fortuneItems?.length || 0) + (player.chanceCards?.length || 0) > 0;
});

// 每次回合切换都提示「轮到谁的回合」，方便小朋友确认设备该交给谁（不提供跳过选项）
const displayVisible = ref(props.visible);

watch(
	() => props.visible,
	(visible) => {
		displayVisible.value = visible;
	},
);

function handleContinue() {
	displayVisible.value = false;
	emit("continue");
}
</script>

<template>
	<Teleport to="body">
		<div v-if="displayVisible" class="local-party-turn-handoff" role="dialog" aria-modal="true" @click="handleContinue">
			<div class="handoff-card" @click.stop>
				<p class="handoff-kicker">本地派对 · 交接设备</p>
				<h2>轮到 {{ playerName || "下一位玩家" }} 的回合！</h2>
				<p class="handoff-tip">请把设备交给 {{ playerName || "下一位玩家" }} 哦～</p>
				<p v-if="hasCards" class="handoff-cards-tip">🎒 别忘了：开始回合后、掷骰子前，可以先点左下角的道具卡 / 机会卡使用</p>
				<button type="button" class="handoff-button" @click="handleContinue">
					我是 {{ playerName || "下一位玩家" }}，开始回合
				</button>
			</div>
		</div>
	</Teleport>
</template>

<style scoped lang="scss">
@use "@src/assets/variables" as *;

.local-party-turn-handoff {
	position: fixed;
	inset: 0;
	z-index: 10000;
	display: grid;
	place-items: center;
	padding: 1.5rem;
	background: rgba(10, 18, 32, 0.78);
	backdrop-filter: blur(8px);
}
.handoff-card {
	@include felt-patch(var(--fp-color-bg-light));
	width: min(30rem, 100%);
	text-align: center;
	padding: 2rem;
	color: #1f2937;
}
.handoff-kicker {
	margin: 0;
	color: var(--fp-color-secondary, #3b82f6);
	font-weight: 700;
	font-size: 1.05rem;
}
h2 {
	margin: 0.75rem 0;
	font-size: 2rem;
	line-height: 1.3;
}
.handoff-tip {
	margin: 0;
	line-height: 1.6;
	font-size: 1.05rem;
}
.handoff-cards-tip {
	margin: 0.9rem 0 0;
	padding: 0.5rem 0.6rem;
	border-radius: 0.6rem;
	background: rgba(245, 158, 11, 0.15);
	color: #92400e;
	font-size: 0.95rem;
	font-weight: 700;
	line-height: 1.5;
}
.handoff-button {
	width: 100%;
	margin-top: 1.25rem;
	padding: 0.95rem 1rem;
	border: 0;
	border-radius: 0.7rem;
	background: var(--fp-color-primary, #2563eb);
	color: white;
	font-size: 1.25rem;
	font-weight: 700;
	cursor: pointer;
}
</style>
