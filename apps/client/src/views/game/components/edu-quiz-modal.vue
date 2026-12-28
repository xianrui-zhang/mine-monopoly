<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from "vue";
import { FPMessage } from "@mine-monopoly/ui";
import { GameEventType } from "@mine-monopoly/types";
import { useEduQuiz } from "@src/store/edu-quiz";
import { useMonopolyClient } from "@src/core/monopoly-client/MonopolyClient";
import useEventBus from "@src/utils/event-bus";
import { configLabel, gradeLabel, volumeLabel } from "@src/utils/edu/mybank";

const quizStore = useEduQuiz();
const active = computed(() => quizStore.active);
const question = computed(() => quizStore.active?.question || null);
const scopeLabel = computed(() =>
	question.value
		? `${question.value.subjectLabel} · ${gradeLabel(question.value.grade)} · ${volumeLabel(question.value.volume)}`
		: configLabel(quizStore.config),
);

let closeTimer: number | undefined;

function clearCloseTimer() {
	if (closeTimer !== undefined) {
		window.clearTimeout(closeTimer);
		closeTimer = undefined;
	}
}

function scheduleClose(delay: number) {
	clearCloseTimer();
	closeTimer = window.setTimeout(() => {
		quizStore.close();
	}, delay);
}

function optionClass(index: number) {
	const current = quizStore.active;
	if (!current || !current.resolved) return "";
	if (current.selectedIndex === index) return current.correct ? "is-correct" : "is-wrong";
	if (question.value && question.value.options[index] === question.value.answer) return "is-correct";
	return "is-dimmed";
}

function submitAnswer(correct: boolean) {
	const current = quizStore.active;
	if (!current || !current.timeoutId) return;
	try {
		useMonopolyClient().answerQuiz(correct, current.timeoutId);
	} catch (error) {
		console.warn("[EduQuiz] 提交答题结果失败", error);
	}
}

function handleSelect(index: number) {
	const current = quizStore.active;
	if (!current || current.resolved) return;
	const result = quizStore.answer(index);
	if (!result) return;
	submitAnswer(result.correct);
	// 答对后可点「去掷骰子」直接掷骰，不点时稍后自动关闭弹窗、回到棋盘自行操作
	scheduleClose(result.correct ? 2500 : 3200);
}

function handleSkip() {
	const current = quizStore.active;
	if (!current) return;
	clearCloseTimer();
	submitAnswer(false);
	quizStore.close();
}

function handleTimeOut(payload?: { timeoutId?: string }) {
	const current = quizStore.active;
	if (!current) return;
	if (payload?.timeoutId && current.timeoutId && payload.timeoutId !== current.timeoutId) return;
	clearCloseTimer();
	quizStore.close();
	FPMessage({ type: "warning", message: "答题超时，本回合直接跳过" });
}

function handleRoundTurn() {
	if (!quizStore.active) return;
	clearCloseTimer();
	quizStore.close();
}

function handleClickedCorrect() {
	clearCloseTimer();
	quizStore.close();
	try {
		useMonopolyClient().rollDice();
	} catch (error) {
		console.warn("[EduQuiz] 掷骰失败", error);
	}
}

onMounted(() => {
	const eventBus = useEventBus();
	eventBus.on(GameEventType.TimeOut, handleTimeOut);
	eventBus.on("round-turn", handleRoundTurn);
});

onBeforeUnmount(() => {
	clearCloseTimer();
	const eventBus = useEventBus();
	eventBus.remove(GameEventType.TimeOut, handleTimeOut);
	eventBus.remove("round-turn", handleRoundTurn);
});
</script>

<template>
	<teleport to="body">
		<div v-if="active" class="edu-quiz-overlay" role="dialog" aria-modal="true" aria-label="我的题库答题">
			<div class="edu-quiz-card">
				<div class="edu-quiz-head">
					<span class="edu-quiz-badge">📚 我的题库 · 答对才能掷骰子</span>
					<span class="edu-quiz-scope">{{ scopeLabel }}</span>
				</div>

				<template v-if="question">
					<div class="edu-quiz-rule">答对才能掷骰子，答错本回合直接跳过</div>
					<div v-if="question.passage" class="edu-quiz-passage">{{ question.passage }}</div>
					<div v-if="question.sub" class="edu-quiz-sub">{{ question.sub }}</div>
					<div class="edu-quiz-text">{{ question.text }}</div>
					<div class="edu-quiz-options">
						<button
							v-for="(option, index) in question.options"
							:key="index"
							type="button"
							class="edu-option"
							:class="optionClass(index)"
							:disabled="active.resolved"
							@click="handleSelect(index)"
						>
							<span class="edu-option-key">{{ "ABCDEFGH"[index] || index + 1 }}</span>
							<span class="edu-option-text">{{ option }}</span>
						</button>
					</div>
					<div v-if="active.resolved" class="edu-quiz-feedback" :class="active.correct ? 'is-ok' : 'is-bad'">
						<template v-if="active.correct">
							✅ 回答正确！现在可以掷骰子了
							<button type="button" class="edu-feedback-btn" @click="handleClickedCorrect">去掷骰子</button>
						</template>
						<template v-else>
							❌ 回答错误，正确答案：{{ question.answer }}
							<span v-if="question.tip" class="edu-quiz-tip">（{{ question.tip }}）</span>
							<div class="edu-quiz-pass-tip">本回合直接跳过，轮到下一位玩家</div>
						</template>
					</div>
				</template>

				<template v-else>
					<div class="edu-quiz-error">⚠️ {{ active.error || "题库加载失败" }}</div>
					<button type="button" class="edu-feedback-btn" @click="handleSkip">跳过本题（本回合跳过）</button>
				</template>
			</div>
		</div>
	</teleport>
</template>

<style lang="scss" scoped>
@use "@src/assets/variables" as *;

.edu-quiz-overlay {
	position: fixed;
	inset: 0;
	z-index: 9999;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 1.2rem;
	background: rgba(15, 23, 42, 0.55);
	backdrop-filter: blur(3px);
}

.edu-quiz-card {
	width: min(36rem, 94vw);
	max-height: 92vh;
	overflow-y: auto;
	border-radius: 1.1rem;
	background: #fffdf5;
	border: 0.25rem solid var(--fp-color-primary, #3b5bdb);
	box-shadow: 0 1rem 2.5rem rgba(15, 23, 42, 0.35);
	padding: 1rem 1.2rem 1.1rem;
	color: #1f2937;
}

.edu-quiz-head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.4rem 0.8rem;
	margin-bottom: 0.4rem;

	.edu-quiz-badge {
		font-weight: 700;
		font-size: 1rem;
		color: var(--fp-color-primary, #3b5bdb);
	}

	.edu-quiz-scope {
		font-size: 0.8rem;
		color: #6b7280;
		background: rgba(59, 91, 219, 0.08);
		border-radius: 0.4rem;
		padding: 0.15rem 0.45rem;
		white-space: nowrap;
	}
}

.edu-quiz-rule {
	font-size: 0.8rem;
	color: #b45309;
	background: rgba(245, 158, 11, 0.12);
	border-radius: 0.4rem;
	padding: 0.25rem 0.5rem;
	margin-bottom: 0.6rem;
}

.edu-quiz-passage {
	white-space: pre-wrap;
	font-size: 0.85rem;
	line-height: 1.55;
	max-height: 8rem;
	overflow-y: auto;
	background: #f8fafc;
	border-left: 0.2rem solid #cbd5e1;
	border-radius: 0.35rem;
	padding: 0.45rem 0.6rem;
	margin-bottom: 0.55rem;
	color: #374151;
}

.edu-quiz-sub {
	font-size: 0.78rem;
	color: #6b7280;
	margin-bottom: 0.2rem;
}

.edu-quiz-text {
	font-size: 1.08rem;
	font-weight: 700;
	line-height: 1.5;
	white-space: pre-wrap;
	margin-bottom: 0.7rem;
}

.edu-quiz-options {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
	gap: 0.5rem;
}

.edu-option {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.55rem 0.65rem;
	border-radius: 0.65rem;
	border: 0.125rem solid #d1d5db;
	background: #fff;
	color: #1f2937;
	font-size: 0.95rem;
	line-height: 1.35;
	text-align: left;
	cursor: pointer;
	transition: transform 0.12s ease, border-color 0.12s ease, background 0.12s ease;

	&:not(:disabled):hover {
		border-color: var(--fp-color-primary, #3b5bdb);
		transform: translateY(-0.06rem);
	}

	&:disabled {
		cursor: default;
	}

	.edu-option-key {
		flex: 0 0 auto;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 0.8rem;
		font-weight: 700;
		background: #eef2ff;
		color: var(--fp-color-primary, #3b5bdb);
	}

	&.is-correct {
		border-color: #16a34a;
		background: #ecfdf5;

		.edu-option-key {
			background: #16a34a;
			color: #fff;
		}
	}

	&.is-wrong {
		border-color: #dc2626;
		background: #fef2f2;

		.edu-option-key {
			background: #dc2626;
			color: #fff;
		}
	}

	&.is-dimmed {
		opacity: 0.55;
	}
}

.edu-quiz-feedback {
	margin-top: 0.75rem;
	font-size: 0.92rem;
	font-weight: 600;
	line-height: 1.5;

	&.is-ok {
		color: #15803d;
	}

	&.is-bad {
		color: #b91c1c;
	}

	.edu-quiz-tip {
		font-weight: 400;
		color: #4b5563;
	}

	.edu-quiz-pass-tip {
		margin-top: 0.2rem;
		font-size: 0.82rem;
		font-weight: 400;
		color: #6b7280;
	}
}

.edu-feedback-btn {
	margin-left: 0.5rem;
	padding: 0.3rem 0.8rem;
	border: none;
	border-radius: 0.5rem;
	background: var(--fp-color-primary, #3b5bdb);
	color: #fff;
	font-size: 0.88rem;
	font-weight: 600;
	cursor: pointer;
	transition: opacity 0.15s ease;

	&:hover {
		opacity: 0.88;
	}
}

.edu-quiz-error {
	color: #b91c1c;
	font-size: 0.95rem;
	margin-bottom: 0.6rem;
}
</style>
