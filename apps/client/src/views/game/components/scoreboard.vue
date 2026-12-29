<script setup lang="ts">
import { computed, ref, watch } from "vue";
import playerCard from "./player-card.vue";
import { useRouter } from "vue-router";
import { useGameData } from "@src/store/game";
import { useEduQuiz } from "@src/store/edu-quiz";
import {
	clearWrongBook,
	loadWrongBook,
	removeWrongQuestion,
	type WrongQuestionRecord,
} from "@src/utils/edu/wrong-book";
import { gradeLabel, volumeLabel } from "@src/utils/edu/mybank";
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

/** 本局学习小报告 */
const quizStats = computed(() => quizStore.stats);
const accuracy = computed(() => {
	const { asked, correct } = quizStats.value;
	if (!asked) return 0;
	return Math.round((correct / asked) * 100);
});
const sessionWrongCount = computed(() => Math.max(0, quizStats.value.asked - quizStats.value.correct));

/** 错题本（本地保存，跨对局累积） */
const wrongBook = ref<WrongQuestionRecord[]>([]);
const wrongBookVisible = ref(false);
function refreshWrongBook() {
	wrongBook.value = loadWrongBook();
}
watch(
	() => isGameOver.value,
	(open) => {
		if (open) refreshWrongBook();
	},
);
function openWrongBook() {
	refreshWrongBook();
	wrongBookVisible.value = true;
}
function handleRemoveWrong(id: string) {
	removeWrongQuestion(id);
	refreshWrongBook();
}
function handleClearWrongBook() {
	clearWrongBook();
	refreshWrongBook();
}

function wrongSubjectLabel(record: WrongQuestionRecord): string {
	const parts = [record.subjectLabel, gradeLabel(record.grade), volumeLabel(record.volume as any)].filter(Boolean);
	return parts.join(" · ");
}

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
					<div class="report-stat">
						<span class="stat-num">{{ quizStats.asked }}</span>
						<span class="stat-label">答题数</span>
					</div>
					<div class="report-stat is-good">
						<span class="stat-num">{{ quizStats.correct }}</span>
						<span class="stat-label">答对</span>
					</div>
					<div class="report-stat is-rate">
						<span class="stat-num">{{ accuracy }}%</span>
						<span class="stat-label">正确率</span>
					</div>
					<div class="report-stat is-bad">
						<span class="stat-num">{{ sessionWrongCount }}</span>
						<span class="stat-label">本局错题</span>
					</div>
				</div>
				<div class="report-actions">
					<button type="button" class="wrong-book-btn" @click="openWrongBook">
						📕 查看错题本<template v-if="wrongBook.length > 0">（{{ wrongBook.length }} 题）</template>
					</button>
					<span class="report-tip">复习错题，下次答对还能拿奖励哦～</span>
				</div>
			</div>
		</div>
	</FpDialog>

	<!-- 错题本弹窗：展示题干、你选的答案、正确答案与解析 -->
	<FpDialog
		v-model:visible="wrongBookVisible"
		:style="{ width: '44rem', maxWidth: '94vw' }"
		confirm-text="关闭"
		@submit="wrongBookVisible = false"
	>
		<template #title>
			<span class="dialog-title">📕 错题本</span>
		</template>
		<div class="wrong-book">
			<div class="wrong-book-head">
				<span v-if="wrongBook.length > 0">共 {{ wrongBook.length }} 道错题，读一读解析，下次就会啦～</span>
				<span v-else>太棒了！错题本空空的～</span>
				<button
					v-if="wrongBook.length > 0"
					type="button"
					class="wrong-clear-btn"
					@click="handleClearWrongBook"
				>
					清空
				</button>
			</div>
			<div v-if="wrongBook.length > 0" class="wrong-list">
				<div class="wrong-item" v-for="record in wrongBook" :key="record.id">
					<div class="wrong-item-head">
						<span class="wrong-tag">{{ wrongSubjectLabel(record) || "错题" }}</span>
						<span class="wrong-count">答错 {{ record.wrongCount }} 次</span>
					</div>
					<div v-if="record.passage" class="wrong-passage">{{ record.passage }}</div>
					<div class="wrong-text">{{ record.text }}</div>
					<div class="wrong-row">
						<span class="wrong-row-label">你选了</span>
						<span class="wrong-mine">{{ record.selected || "（未作答）" }}</span>
					</div>
					<div class="wrong-row">
						<span class="wrong-row-label">正确答案</span>
						<span class="wrong-answer">{{ record.answer }}</span>
					</div>
					<div v-if="record.kp" class="wrong-kp">📌 知识点：{{ record.kp }}</div>
					<div v-if="record.tip" class="wrong-tip">💡 {{ record.tip }}</div>
					<button type="button" class="wrong-done-btn" @click="handleRemoveWrong(record.id)">
						✅ 我记住啦，移出错题本
					</button>
				</div>
			</div>
		</div>
	</FpDialog>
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
	&.is-bad .stat-num {
		color: #b91c1c;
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

.wrong-book {
	display: flex;
	flex-direction: column;
	gap: 0.55rem;
	min-width: min(36rem, 82vw);
}

.wrong-book-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	font-size: 0.95rem;
	font-weight: 600;
	color: #6b4e1f;
}

.wrong-clear-btn {
	border: 0.08rem solid #fca5a5;
	background: #fff;
	color: #b91c1c;
	border-radius: 0.45rem;
	font-size: 0.82rem;
	padding: 0.25rem 0.6rem;
	cursor: pointer;
	flex-shrink: 0;
}

.wrong-list {
	display: flex;
	flex-direction: column;
	gap: 0.55rem;
	max-height: 52vh;
	overflow-y: auto;
	padding-right: 0.15rem;
}

.wrong-item {
	display: flex;
	flex-direction: column;
	gap: 0.3rem;
	border-radius: 0.7rem;
	background: #ffffff;
	border: 0.08rem solid #fecaca;
	padding: 0.55rem 0.65rem;

	.wrong-item-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
	}

	.wrong-tag {
		font-size: 0.78rem;
		font-weight: 700;
		color: #92400e;
		background: #fef3c7;
		border-radius: 999px;
		padding: 0.08rem 0.5rem;
	}

	.wrong-count {
		font-size: 0.78rem;
		color: #b91c1c;
	}

	.wrong-passage {
		font-size: 0.85rem;
		color: #6b7280;
		background: #f8fafc;
		border-left: 0.15rem solid #cbd5e1;
		border-radius: 0.3rem;
		padding: 0.25rem 0.4rem;
		max-height: 4.5rem;
		overflow-y: auto;
		white-space: pre-wrap;
	}

	.wrong-text {
		font-size: 1.02rem;
		font-weight: 700;
		color: #1f2937;
		line-height: 1.45;
		white-space: pre-wrap;
	}

	.wrong-row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	.wrong-row-label {
		font-size: 0.8rem;
		font-weight: 700;
		color: #4b5563;
		background: #f3f4f6;
		border-radius: 0.4rem;
		padding: 0.08rem 0.42rem;
	}

	.wrong-mine {
		font-size: 0.95rem;
		font-weight: 700;
		color: #b91c1c;
		text-decoration: line-through;
	}

	.wrong-answer {
		font-size: 1.05rem;
		font-weight: 800;
		color: #15803d;
	}

	.wrong-kp {
		font-size: 0.88rem;
		font-weight: 600;
		color: #1d4ed8;
	}

	.wrong-tip {
		font-size: 0.9rem;
		color: #4b5563;
		line-height: 1.45;
		white-space: pre-wrap;
	}

	.wrong-done-btn {
		align-self: flex-start;
		border: none;
		border-radius: 0.5rem;
		background: #dcfce7;
		color: #15803d;
		font-size: 0.86rem;
		font-weight: 700;
		padding: 0.35rem 0.7rem;
		cursor: pointer;
		transition: filter 0.15s ease;

		&:hover {
			filter: brightness(0.96);
		}
	}
}
</style>
