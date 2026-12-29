<script setup lang="ts">
import { computed, ref, watch } from "vue";
import playerCard from "./player-card.vue";
import { useRouter } from "vue-router";
import { useGameData } from "@src/store/game";
import { useEduQuiz } from "@src/store/edu-quiz";
import WrongBookDialog from "@src/components/common/wrong-book-dialog.vue";
import type { PlayerInfo } from "@mine-monopoly/types";
import FpDialog from "@src/components/utils/fp-dialog/fp-dialog.vue";

const router = useRouter();
const gameData = useGameData();
const quizStore = useEduQuiz();
const isGameOver = computed(() => gameData.isGameOver);
const playerListSorted = computed(() => {
	const ranking = gameData.rankedPlayerIds;
	if (ranking.length > 0) {
		const rankedIds = new Set(ranking);
		const ranked = ranking
			.map((id) => gameData.players.find((p) => p.id === id))
			.filter((p): p is PlayerInfo => p !== undefined);
		const unranked = gameData.players.filter((p) => !rankedIds.has(p.id));
		return [...ranked, ...unranked];
	}
	return [...gameData.players].sort((playerA, playerB) => playerB.money - playerA.money);
});

/** 本局学习小报告（儿童端突出进步：累计答对 / 最长连对 / 错题掌握） */
const quizStats = computed(() => quizStore.stats);
const accuracy = computed(() => {
	const { asked, correct } = quizStats.value;
	if (!asked) return 0;
	return Math.round((correct / asked) * 100);
});
const sessionWrongCount = computed(() => Math.max(0, quizStats.value.asked - quizStats.value.correct));
const totalCorrect = computed(() =>
	(gameData.players || []).reduce((sum, player) => sum + (player.quizCorrectTotal || 0), 0),
);
const bestStreak = computed(() =>
	(gameData.players || []).reduce((max, player) => Math.max(max, player.quizBestStreak || 0), 0),
);

/** 错题本弹窗（独立组件，大厅也能打开） */
const wrongBookVisible = ref(false);

function rankClass(index: number) {
	if (index === 0) return "rank-gold";
	if (index === 1) return "rank-silver";
	if (index === 2) return "rank-bronze";
	return "";
}

function toRoomList() {
	useGameData().$reset();
	router.replace("/room");
}
</script>

<template>
	<FpDialog
		:visible="isGameOver"
		:closable="false"
		confirm-text="返回大厅"
		:style="{ width: '40rem', maxWidth: '94vw' }"
		@submit="toRoomList"
	>
		<template #title>
			<span class="dialog-title">游戏结束</span>
		</template>
		<div class="scoreboard-body">
			<div class="player-list-container">
				<div
					class="player-row"
					v-for="(player, index) in playerListSorted"
					:key="player.id"
				>
					<div class="rank-badge" :class="rankClass(index)">{{ index + 1 }}</div>
					<playerCard :player="player" :round-mark="false" />
				</div>
			</div>

			<div class="learning-report">
				<div class="report-title">📚 本局学习小报告</div>
				<div class="report-stats">
					<div class="report-stat is-good">
						<span class="stat-num">{{ totalCorrect }}</span>
						<span class="stat-label">累计答对</span>
					</div>
					<div class="report-stat is-rate">
						<span class="stat-num">{{ bestStreak }}</span>
						<span class="stat-label">最长连对</span>
					</div>
					<div class="report-stat">
						<span class="stat-num">{{ quizStats.asked }}</span>
						<span class="stat-label">答题数</span>
					</div>
					<div class="report-stat">
						<span class="stat-num">{{ accuracy }}%</span>
						<span class="stat-label">正确率</span>
					</div>
				</div>
				<div class="report-actions">
					<button type="button" class="wrong-book-btn" @click="wrongBookVisible = true">
						📕 查看错题本
					</button>
					<span class="report-tip">去错题本练一题，答对就标记「已掌握」！</span>
				</div>
			</div>
		</div>
	</FpDialog>

	<!-- 错题本：待复习 / 已掌握 / 变式练习 / 家长数据 -->
	<WrongBookDialog v-model:visible="wrongBookVisible" />
</template>

<style lang="scss" scoped>
.dialog-title {
	font-size: 1.4rem;
}

.scoreboard-body {
	display: flex;
	flex-direction: column;
	gap: 0.9rem;
}

.player-list-container {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.6rem;
	padding: 0.3rem 0;
}

.player-row {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 0.8rem;
}

.rank-badge {
	width: 2.6rem;
	height: 2.6rem;
	border-radius: 50%;
	text-align: center;
	line-height: 2.6rem;
	font-size: 1.3rem;
	font-weight: 700;
	color: #fff;
	text-shadow: 0 0.0625rem 0.125rem rgba(0, 0, 0, 0.3);
	background-color: var(--fp-color-primary);
	flex-shrink: 0;

	&.rank-gold {
		background: linear-gradient(135deg, #f9d423, #e8a400);
		box-shadow: 0 0 0.5rem rgba(249, 212, 35, 0.6);
	}

	&.rank-silver {
		background: linear-gradient(135deg, #c9ced3, #8e9aab);
		box-shadow: 0 0 0.375rem rgba(169, 179, 191, 0.5);
	}

	&.rank-bronze {
		background: linear-gradient(135deg, #da9b6a, #a0643a);
		box-shadow: 0 0 0.375rem rgba(205, 127, 50, 0.5);
	}
}

.learning-report {
	border-radius: 0.9rem;
	border: 0.12rem solid rgba(180, 83, 9, 0.3);
	background: rgba(255, 251, 235, 0.92);
	padding: 0.7rem 0.85rem 0.8rem;
	color: #6b4e1f;
}

.report-title {
	font-size: 1.1rem;
	font-weight: 800;
	color: #92400e;
	text-align: center;
	margin-bottom: 0.5rem;
}

.report-stats {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 0.45rem;
}

.report-stat {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.1rem;
	padding: 0.4rem 0.3rem;
	border-radius: 0.6rem;
	background: #ffffff;
	border: 0.08rem solid rgba(180, 83, 9, 0.18);

	.stat-num {
		font-size: 1.35rem;
		font-weight: 900;
		color: #374151;
	}

	.stat-label {
		font-size: 0.82rem;
		color: #6b7280;
	}

	&.is-good .stat-num {
		color: #15803d;
	}
	&.is-rate .stat-num {
		color: #1d4ed8;
	}
}

.report-actions {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 0.45rem 0.75rem;
	margin-top: 0.6rem;
}

.wrong-book-btn {
	border: none;
	border-radius: 0.6rem;
	background: var(--fp-color-primary);
	color: #fff;
	font-size: 1.02rem;
	font-weight: 700;
	padding: 0.55rem 1.1rem;
	cursor: pointer;
	transition: opacity 0.15s ease;

	&:hover {
		opacity: 0.9;
	}
}

.report-tip {
	font-size: 0.85rem;
	color: #8a6a3a;
}
</style>
