<script setup lang="ts">
import { computed, ref, watch } from "vue";
import FpDialog from "@src/components/utils/fp-dialog/fp-dialog.vue";
import { FPMessage } from "@mine-monopoly/ui";
import { useEduQuiz } from "@src/store/edu-quiz";
import { useGameData } from "@src/store/game";
import { EDU_SUBJECTS, gradeLabel, volumeLabel } from "@src/utils/edu/mybank";
import { generateQuizQuestion, isQuizAnswerCorrect, recordQuizAnswer, type EduQuizQuestion } from "@src/utils/edu/mybank";
import {
	addWrongQuestion,
	loadWrongBook,
	markWrongMastered,
	removeWrongQuestion,
	type WrongQuestionRecord,
} from "@src/utils/edu/wrong-book";
import type { EduSubject, EduVolume } from "edu-bank";

const visible = defineModel<boolean>("visible", { default: false });

const quizStore = useEduQuiz();
const gameData = useGameData();

const tab = ref<"review" | "mastered">("review");
const book = ref<WrongQuestionRecord[]>([]);
const parentOpen = ref(false);

/** 变式练习状态：同知识点/同范围的新题目，答对即标记「已掌握」 */
const practice = ref<null | {
	record: WrongQuestionRecord;
	question: EduQuizQuestion;
	selectedIndex: number | null;
	resolved: boolean;
	correct: boolean;
}>(null);

function refresh() {
	book.value = loadWrongBook();
}

watch(
	() => visible.value,
	(open) => {
		if (open) {
			refresh();
			practice.value = null;
		}
	},
);

const reviewList = computed(() => book.value.filter((item) => !item.mastered));
const masteredList = computed(() => book.value.filter((item) => item.mastered));
const list = computed(() => (tab.value === "mastered" ? masteredList.value : reviewList.value));

/** 家长视图数据：本局答题统计 + 错题掌握情况 */
const parentStats = computed(() => {
	const { asked, correct } = quizStore.stats;
	const accuracy = asked > 0 ? Math.round((correct / asked) * 100) : 0;
	const bestStreak = (gameData.players || []).reduce((max, player) => Math.max(max, player.quizBestStreak || 0), 0);
	const totalCorrect = (gameData.players || []).reduce((sum, player) => sum + (player.quizCorrectTotal || 0), 0);
	return {
		asked,
		correct,
		accuracy,
		bestStreak,
		totalCorrect,
		reviewCount: reviewList.value.length,
		masteredCount: masteredList.value.length,
	};
});

function subjectTagOf(record: WrongQuestionRecord): string {
	const parts = [record.subjectLabel, gradeLabel(record.grade), volumeLabel(record.volume as EduVolume)].filter(Boolean);
	return parts.join(" · ") || "错题";
}

/** 变式练习抽题：同科目/年级/册别、同一知识点的新题 */
function pickSimilarQuestion(record: WrongQuestionRecord): EduQuizQuestion | null {
	if (!record.kp) return null;
	const config = {
		subject: (record.subject as EduSubject) || EDU_SUBJECTS.find((subject) => subject.label === record.subjectLabel)?.value || quizStore.subject,
		grade: record.grade || quizStore.grade,
		volume: (record.volume as EduVolume) ?? "",
	};
	for (let attempt = 0; attempt < 14; attempt++) {
		let question: EduQuizQuestion;
		try {
			question = generateQuizQuestion(config, record.kp);
		} catch {
			return null;
		}
		if (question.id === record.id) continue;
		if (question.text === record.text && question.passage === record.passage) continue;
		if (question.kp && question.kp === record.kp) return question;
	}
	return null;
}

function startPractice(record: WrongQuestionRecord) {
	const question = pickSimilarQuestion(record);
	if (!question) {
		FPMessage({ type: "warning", message: "暂时没有同知识点的新题，请稍后再试" });
		return;
	}
	practice.value = { record, question, selectedIndex: null, resolved: false, correct: false };
}

function selectPracticeOption(index: number) {
	const state = practice.value;
	if (!state || state.resolved) return;
	state.selectedIndex = index;
	state.correct = isQuizAnswerCorrect(state.question, state.question.options[index] ?? "");
	state.resolved = true;
	// 练习结果写回学习统计；答错的新题同样进入错题本
	recordQuizAnswer(state.question, state.correct, 0);
	if (!state.correct) {
		addWrongQuestion(state.question, index);
		return;
	}
	// 答对变式题：原错题标记「已掌握」（保留历史）
	markWrongMastered(state.record.id);
	refresh();
}

function finishPractice() {
	practice.value = null;
	refresh();
}

function handleRemove(record: WrongQuestionRecord) {
	removeWrongQuestion(record.id);
	refresh();
}
</script>

<template>
	<FpDialog
		v-model:visible="visible"
		:style="{ width: '44rem', maxWidth: '94vw' }"
		confirm-text="关闭"
		@submit="visible = false"
	>
		<template #title>
			<span class="wb-dialog-title">📕 错题本</span>
		</template>
		<div class="wrong-book">
			<!-- 变式练习弹层：同知识点再练一题，答对即掌握 -->
			<div v-if="practice" class="practice-layer">
				<div class="practice-head">
					<span class="practice-tag">🔄 变式练习 · 答对就掌握</span>
					<span class="practice-origin">原题：{{ practice.record.text.slice(0, 18) }}…</span>
				</div>
				<div v-if="practice.question.passage" class="practice-passage">{{ practice.question.passage }}</div>
				<div class="practice-text">{{ practice.question.text }}</div>
				<div class="practice-options">
					<button
						v-for="(option, index) in practice.question.options"
						:key="index"
						type="button"
						class="practice-option"
						:class="{
							'is-picked': practice.selectedIndex === index,
							'is-right': practice.resolved && option === practice.question.answer,
							'is-wrongpick': practice.resolved && practice.selectedIndex === index && !practice.correct,
						}"
						:disabled="practice.resolved"
						@click="selectPracticeOption(index)"
					>
						{{ option }}
					</button>
				</div>
				<div v-if="practice.resolved" class="practice-result" :class="practice.correct ? 'is-ok' : 'is-bad'">
					<template v-if="practice.correct">
						✅ 太棒了，已掌握！这道错题已标记为「已掌握」～
					</template>
					<template v-else>
						❌ 正确答案：<b>{{ practice.question.answer }}</b>
						<span v-if="practice.question.tip" class="practice-tip">（{{ practice.question.tip }}）</span>
					</template>
				</div>
				<div class="practice-actions">
					<button
						v-if="practice.resolved && !practice.correct"
						type="button"
						class="practice-btn is-primary"
						@click="startPractice(practice.record)"
					>
						🔄 再练一题
					</button>
					<button type="button" class="practice-btn" @click="finishPractice">
						{{ practice.resolved && practice.correct ? "完成" : "返回错题本" }}
					</button>
				</div>
			</div>

			<template v-else>
				<div class="wb-tabs">
					<button type="button" class="wb-tab" :class="{ 'is-active': tab === 'review' }" @click="tab = 'review'">
						待复习（{{ reviewList.length }}）
					</button>
					<button type="button" class="wb-tab" :class="{ 'is-active': tab === 'mastered' }" @click="tab = 'mastered'">
						✅ 已掌握（{{ masteredList.length }}）
					</button>
					<button type="button" class="wb-parent-toggle" @click="parentOpen = !parentOpen">
						{{ parentOpen ? "收起家长数据" : "👨‍👩‍👧 家长数据" }}
					</button>
				</div>

				<!-- 家长视图：详细数据默认收起，儿童端只看到进步 -->
				<div v-if="parentOpen" class="wb-parent-stats">
					<div class="wb-parent-row"><span>本局答题数</span><b>{{ parentStats.asked }}</b></div>
					<div class="wb-parent-row"><span>本局答对</span><b>{{ parentStats.correct }}</b></div>
					<div class="wb-parent-row"><span>本局正确率</span><b>{{ parentStats.accuracy }}%</b></div>
					<div class="wb-parent-row"><span>累计答对（含订正）</span><b>{{ parentStats.totalCorrect }}</b></div>
					<div class="wb-parent-row"><span>最长连对</span><b>{{ parentStats.bestStreak }}</b></div>
					<div class="wb-parent-row"><span>错题掌握情况</span><b>待复习 {{ parentStats.reviewCount }} · 已掌握 {{ parentStats.masteredCount }}</b></div>
				</div>

				<div v-if="list.length === 0" class="wb-empty">
					{{ tab === "mastered" ? "还没有已掌握的错题，去「待复习」练一题吧～" : "太棒了！错题本空空的～" }}
				</div>
				<div v-else class="wb-list">
					<div class="wb-item" v-for="record in list" :key="record.id">
						<div class="wb-item-head">
							<span class="wb-tag">{{ subjectTagOf(record) }}</span>
							<span class="wb-count">答错 {{ record.wrongCount }} 次</span>
						</div>
						<div v-if="record.passage" class="wb-passage">{{ record.passage }}</div>
						<div class="wb-text">{{ record.text }}</div>
						<div class="wb-row">
							<span class="wb-row-label">你选了</span>
							<span class="wb-mine">{{ record.selected || "（未作答）" }}</span>
						</div>
						<div class="wb-row">
							<span class="wb-row-label">正确答案</span>
							<span class="wb-answer">{{ record.answer }}</span>
						</div>
						<div v-if="record.kp" class="wb-kp">📌 知识点：{{ record.kp }}</div>
						<div v-if="record.tip" class="wb-tip">💡 {{ record.tip }}</div>
						<div class="wb-item-actions">
							<template v-if="tab === 'review'">
								<button type="button" class="wb-btn is-primary" @click="startPractice(record)">🔄 再练一题</button>
							</template>
							<button type="button" class="wb-btn is-plain" @click="handleRemove(record)">移除</button>
						</div>
					</div>
				</div>
				<div class="wb-footnote">💡 练一题同知识点的新题目，答对就会标记「已掌握」（历史保留，不删除）</div>
			</template>
		</div>
	</FpDialog>
</template>

<style lang="scss" scoped>
.wb-dialog-title {
	font-size: 1.4rem;
}

.wrong-book {
	display: flex;
	flex-direction: column;
	gap: 0.55rem;
	min-width: min(36rem, 82vw);
}

.wb-tabs {
	display: flex;
	align-items: center;
	gap: 0.4rem;

	.wb-tab {
		border: 0.1rem solid rgba(180, 83, 9, 0.35);
		background: #fff;
		color: #92400e;
		border-radius: 999px;
		font-size: 0.92rem;
		font-weight: 700;
		padding: 0.35rem 0.85rem;
		cursor: pointer;
		transition: all 0.15s ease;

		&.is-active {
			background: var(--fp-color-primary);
			border-color: var(--fp-color-primary);
			color: #fff;
		}
	}

	.wb-parent-toggle {
		margin-left: auto;
		border: none;
		background: rgba(59, 130, 246, 0.12);
		color: #1d4ed8;
		border-radius: 999px;
		font-size: 0.82rem;
		font-weight: 700;
		padding: 0.32rem 0.7rem;
		cursor: pointer;
	}
}

.wb-parent-stats {
	display: flex;
	flex-direction: column;
	gap: 0.25rem;
	border-radius: 0.6rem;
	background: rgba(239, 246, 255, 0.9);
	border: 0.08rem solid rgba(59, 130, 246, 0.3);
	padding: 0.5rem 0.7rem;

	.wb-parent-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 0.9rem;
		color: #374151;

		b {
			color: #1d4ed8;
		}
	}
}

.wb-empty {
	text-align: center;
	font-size: 1rem;
	color: #6b7280;
	padding: 1.2rem 0;
}

.wb-list {
	display: flex;
	flex-direction: column;
	gap: 0.55rem;
	max-height: 48vh;
	overflow-y: auto;
	padding-right: 0.15rem;
}

.wb-item {
	display: flex;
	flex-direction: column;
	gap: 0.3rem;
	border-radius: 0.7rem;
	background: #ffffff;
	border: 0.08rem solid #fecaca;
	padding: 0.55rem 0.65rem;
}

.wb-item-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.4rem;
}

.wb-tag {
	font-size: 0.78rem;
	font-weight: 700;
	color: #92400e;
	background: #fef3c7;
	border-radius: 999px;
	padding: 0.08rem 0.5rem;
}

.wb-count {
	font-size: 0.78rem;
	color: #b91c1c;
}

.wb-passage {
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

.wb-text {
	font-size: 1.02rem;
	font-weight: 700;
	color: #1f2937;
	line-height: 1.45;
	white-space: pre-wrap;
}

.wb-row {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 0.4rem;
}

.wb-row-label {
	font-size: 0.8rem;
	font-weight: 700;
	color: #4b5563;
	background: #f3f4f6;
	border-radius: 0.4rem;
	padding: 0.08rem 0.42rem;
}

.wb-mine {
	font-size: 0.95rem;
	font-weight: 700;
	color: #b91c1c;
	text-decoration: line-through;
}

.wb-answer {
	font-size: 1.05rem;
	font-weight: 800;
	color: #15803d;
}

.wb-kp {
	font-size: 0.88rem;
	font-weight: 600;
	color: #1d4ed8;
}

.wb-tip {
	font-size: 0.9rem;
	color: #4b5563;
	line-height: 1.45;
	white-space: pre-wrap;
}

.wb-item-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 0.4rem;
	margin-top: 0.15rem;
}

.wb-btn {
	border: none;
	border-radius: 0.5rem;
	font-size: 0.88rem;
	font-weight: 700;
	padding: 0.4rem 0.75rem;
	cursor: pointer;
	transition: filter 0.15s ease;

	&:hover {
		filter: brightness(0.95);
	}

	&.is-primary {
		background: #16a34a;
		color: #fff;
	}

	&.is-ok {
		background: #fef3c7;
		color: #b45309;
	}

	&.is-plain {
		background: #f3f4f6;
		color: #6b7280;
	}
}

.wb-footnote {
	font-size: 0.82rem;
	color: #8a6a3a;
	text-align: center;
}

/* 变式练习弹层 */
.practice-layer {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	border-radius: 0.8rem;
	background: #f0fdf4;
	border: 0.12rem solid #86efac;
	padding: 0.7rem 0.8rem 0.8rem;
}

.practice-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 0.3rem;

	.practice-tag {
		font-size: 0.92rem;
		font-weight: 800;
		color: #15803d;
	}

	.practice-origin {
		font-size: 0.8rem;
		color: #6b7280;
	}
}

.practice-passage {
	font-size: 0.9rem;
	color: #4b5563;
	background: #ffffff;
	border-left: 0.15rem solid #86efac;
	border-radius: 0.3rem;
	padding: 0.3rem 0.45rem;
	white-space: pre-wrap;
	max-height: 5rem;
	overflow-y: auto;
}

.practice-text {
	font-size: 1.15rem;
	font-weight: 800;
	color: #1f2937;
	line-height: 1.5;
	white-space: pre-wrap;
}

.practice-options {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
	gap: 0.45rem;
}

.practice-option {
	padding: 0.6rem 0.7rem;
	border-radius: 0.6rem;
	border: 0.12rem solid #d1d5db;
	background: #fff;
	color: #1f2937;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.35;
	text-align: left;
	cursor: pointer;
	transition: border-color 0.12s ease, transform 0.12s ease;

	&:not(:disabled):hover {
		border-color: #16a34a;
		transform: translateY(-0.06rem);
	}

	&:disabled {
		cursor: default;
	}

	&.is-right {
		border-color: #16a34a;
		background: #ecfdf5;
	}

	&.is-wrongpick {
		border-color: #dc2626;
		background: #fef2f2;
	}
}

.practice-result {
	font-size: 1rem;
	font-weight: 700;
	line-height: 1.5;

	&.is-ok {
		color: #15803d;
	}

	&.is-bad {
		color: #b91c1c;
	}

	.practice-tip {
		font-weight: 500;
		color: #4b5563;
	}
}

.practice-actions {
	display: flex;
	justify-content: flex-end;
	gap: 0.5rem;
}

.practice-btn {
	border: none;
	border-radius: 0.55rem;
	background: #f3f4f6;
	color: #374151;
	font-size: 0.98rem;
	font-weight: 700;
	padding: 0.5rem 0.95rem;
	cursor: pointer;

	&.is-primary {
		background: #16a34a;
		color: #fff;
	}
}
</style>
