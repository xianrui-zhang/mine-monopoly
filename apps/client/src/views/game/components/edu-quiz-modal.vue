<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { FPMessage } from "@mine-monopoly/ui";
import { GameEventType } from "@mine-monopoly/types";
import { useEduQuiz } from "@src/store/edu-quiz";
import { useRoomInfo, useUtil } from "@src/store";
import { useGameData } from "@src/store/game";
import { useLocalParty } from "@src/store/local-party";
import { useMonopolyClient } from "@src/core/monopoly-client/MonopolyClient";
import useEventBus from "@src/utils/event-bus";
import { configLabel, gradeLabel, recordQuizAnswer, volumeLabel } from "@src/utils/edu/mybank";

const quizStore = useEduQuiz();
const active = computed(() => quizStore.active);
const question = computed(() => quizStore.active?.question || null);
const localPartyStore = useLocalParty();
const scopeLabel = computed(() =>
	question.value
		? `${question.value.subjectLabel} · ${gradeLabel(question.value.grade)} · ${volumeLabel(question.value.volume)}`
		: configLabel(quizStore.config),
);
const gameDataStore = useGameData();
const roomInfoStore = useRoomInfo();
const utilStore = useUtil();
const availableCardCount = computed(() => {
	const player = gameDataStore.players.find((player) => player.id === active.value?.playerId);
	return (player?.fortuneItems?.length || 0) + (player?.chanceCards?.length || 0);
});
/** 当前答题玩家昵称，避免小朋友不知道轮到谁答题 */
const playerName = computed(() => {
	const playerId = active.value?.playerId;
	if (!playerId) return "";
	const fromGame = gameDataStore.players.find((player) => player.id === playerId)?.user?.username;
	if (fromGame) return fromGame;
	return roomInfoStore.userList.find((user) => user.userId === playerId)?.username || "";
});
/** 答题倒计时：在弹窗内显示剩余秒数，超时按答错处理 */
const remainingSeconds = computed(() => {
	const current = active.value;
	if (!current || current.resolved || !current.ackedVisible) return null;
	const total = current.timeoutSeconds || 45;
	return utilStore.waitingFor.timeoutId === current.timeoutId
		? Math.max(0, Math.min(total, utilStore.waitingFor.remainingTime))
		: total;
});

/** 答错后的醒目结果弹窗：先在题面短暂展示正确选项，再切换为大号提示，需玩家点击确认 */
const wrongDialogVisible = ref(false);
/** 已点击「再答一题」，等待 Worker 下发下一题 */
const retrying = ref(false);
/** 答错弹窗展示：玩家当时选择的错误选项文本 */
const selectedOptionText = computed(() => {
	const current = active.value;
	if (!current?.question || current.selectedIndex === null || current.selectedIndex === undefined) return "";
	return current.question.options[current.selectedIndex] || "";
});
/** 当前答题玩家的连对次数 */
const currentStreak = computed(() => {
	const playerId = active.value?.playerId;
	if (!playerId) return 0;
	return gameDataStore.players.find((player) => player.id === playerId)?.quizStreak || 0;
});
/** 当前答题玩家本局累计答对数（含认真订正，永不清零） */
const currentCorrectTotal = computed(() => {
	const playerId = active.value?.playerId;
	if (!playerId) return 0;
	return gameDataStore.players.find((player) => player.id === playerId)?.quizCorrectTotal || 0;
});

// 新的答题请求或弹窗关闭时复位错误弹窗状态
watch(
	() => quizStore.active?.timeoutId ?? null,
	() => {
		wrongDialogVisible.value = false;
		retrying.value = false;
	},
);

/**
 * 题目可见确认：本地派对确认交接后（或非本地派对弹窗出现后）才向 Worker 发送 QuizAck，
 * Worker 收到后才开始答题倒计时——停留在交接/引导页的时间不会挤占答题时间。
 */
function ackVisibleIfNeeded() {
	const current = quizStore.active;
	if (!current || current.resolved || current.ackedVisible) return;
	if (quizStore.guideVisible || utilStore.gamePaused) return;
	if (localPartyStore.isActive && localPartyStore.handoffVisible) return;
	if (!quizStore.markVisible(current.timeoutId)) return;
	try {
		useMonopolyClient().ackQuizVisible(current.timeoutId);
	} catch (error) {
		console.warn("[EduQuiz] 确认题目可见失败", error);
	}
}
watch(
	[() => quizStore.active?.timeoutId ?? null, () => localPartyStore.handoffVisible, () => quizStore.guideVisible, () => utilStore.gamePaused],
	() => ackVisibleIfNeeded(),
	{ immediate: true, flush: "post" },
);

let closeTimer: number | undefined;

function clearCloseTimer() {
	if (closeTimer !== undefined) {
		window.clearTimeout(closeTimer);
		closeTimer = undefined;
	}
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
	clearCloseTimer();
	if (result.correct) {
		submitAnswer(true);
		return;
	}
	// 答错：先让选项的对错颜色停留片刻，再弹出醒目的大号错误弹窗；
	// 玩家点确认前不向 Worker 提交失败结果，避免本地派对交接弹窗抢在错误提示之前出现。
	closeTimer = window.setTimeout(() => {
		closeTimer = undefined;
		wrongDialogVisible.value = true;
	}, 1200);
}

/** 答错弹窗点「我知道啦，跳过」：此时才向 Worker 提交失败，本回合跳过并轮到下一位 */
function handleConfirmWrong() {
	const current = quizStore.active;
	if (!current || current.correct !== false) return;
	clearCloseTimer();
	submitAnswer(false);
	quizStore.close();
}

/** 答错弹窗点「再答一题翻盘」：仅第一题可点，带上知识点与解析请求同知识点订正题 */
function handleRetry() {
	const current = quizStore.active;
	if (!current || current.correct !== false || current.attempt !== 1 || retrying.value) return;
	clearCloseTimer();
	retrying.value = true;
	try {
		useMonopolyClient().answerQuiz(false, current.timeoutId, true, current.question?.kp, current.question?.tip);
	} catch (error) {
		retrying.value = false;
		console.warn("[EduQuiz] 请求同知识点订正题失败", error);
	}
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
	if (payload?.timeoutId !== current.timeoutId) return;
	clearCloseTimer();
	// 超时单独记录为「未作答」（mode=timeout），与答错区分，保证学习统计完整
	if (!current.resolved && current.question) {
		recordQuizAnswer(current.question, false, (Date.now() - current.startedAt) / 1000, "timeout");
	}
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
}

function handleRollDice() {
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
		<div v-if="active && !utilStore.gamePaused" class="edu-quiz-overlay" role="dialog" aria-modal="true" aria-label="我的题库答题">
			<!-- 答错结果弹窗：大号醒目提示，需玩家点击确认后才轮到下一位 -->
			<div
				v-if="active.resolved && active.correct === false && wrongDialogVisible"
				class="edu-quiz-card edu-wrong-card"
				role="alertdialog"
				aria-modal="true"
				aria-label="回答错误，本回合不能掷骰子"
			>
				<div class="edu-wrong-emoji" aria-hidden="true">🤔</div>
				<div class="edu-wrong-title">差一点点！</div>
				<div v-if="playerName" class="edu-wrong-who">{{ playerName }} 答错了</div>
				<div class="edu-wrong-main">看看解析，下次一定会～</div>
				<div v-if="question" class="edu-wrong-review">
					<div class="edu-wrong-question">{{ question.text }}</div>
					<div class="edu-wrong-row">
						<span class="edu-wrong-row-label">你选了</span>
						<span class="edu-wrong-mine">{{ selectedOptionText || "（未作答）" }}</span>
					</div>
					<div class="edu-wrong-row">
						<span class="edu-wrong-row-label">正确答案</span>
						<span class="edu-wrong-answer-text">{{ question.answer }}</span>
					</div>
					<div v-if="question.kp" class="edu-wrong-kp">📌 知识点：{{ question.kp }}</div>
					<div v-if="question.tip" class="edu-wrong-tip">💡 {{ question.tip }}</div>
				</div>
				<div class="edu-wrong-actions">
					<button v-if="active.attempt === 1" type="button" class="edu-wrong-retry" :disabled="retrying" @click="handleRetry">
						{{ retrying ? "正在准备订正题…" : "🔄 再答一题翻盘！" }}
					</button>
					<button type="button" class="edu-wrong-confirm" @click="handleConfirmWrong">知道啦，跳过</button>
				</div>
				<div class="edu-wrong-hint">
					{{ active.attempt === 1 ? "再答一道同知识点订正题，答对就能继续掷骰子（本回合限一次）" : "本回合翻盘机会已用完，答错将跳过本回合" }}
				</div>
			</div>
			<div v-else class="edu-quiz-card">
				<div class="edu-quiz-head">
					<span class="edu-quiz-badge">{{ active.attempt === 2 ? "🔄 同知识点订正 · 答对继续掷骰子" : "📚 学习小问答 · 答对才能掷骰子" }}</span>
					<span class="edu-quiz-scope">{{ scopeLabel }}</span>
				</div>

				<div v-if="playerName" class="edu-quiz-player">
					<span class="edu-quiz-player-label">轮到</span>
					<span class="edu-quiz-player-name">{{ playerName }}</span>
					<span class="edu-quiz-player-label">答题</span>
				</div>

				<div v-if="remainingSeconds !== null" class="edu-quiz-countdown" :class="{ 'is-urgent': remainingSeconds <= 10 }">
					<span class="edu-quiz-countdown-clock" aria-hidden="true">⏳</span>
					<span>剩余 <b>{{ remainingSeconds }}</b> 秒</span>
					<span class="edu-quiz-countdown-tip">超时按答错处理</span>
				</div>

				<div v-if="active.attempt === 2" class="edu-quiz-reward is-retry">
					<span>🔄 认真订正：答对 +50 元订正奖励，同样计入进步！</span>
				</div>
				<div v-else class="edu-quiz-reward">
					<span>🎁 答对 +100 元</span>
					<span>🌟 每答对 3 题奖 500 元</span>
					<span class="edu-quiz-reward-streak">⭐ 已答对 {{ currentCorrectTotal }} 题</span>
				</div>

				<template v-if="question">
					<div class="edu-quiz-rule">{{ active.attempt === 2 ? "同知识点订正题：答对就能继续掷骰子，答错或超时本回合跳过" : "答对才能掷骰子，答错或超时本回合直接跳过" }}</div>
					<div v-if="active.attempt === 2" class="edu-quiz-review-hint">
						<span class="edu-quiz-review-label">💡 订正提示</span>
						<span>{{ active.reviewTip || question.tip || "回忆上一题的知识点，再仔细想一想～" }}</span>
						<span v-if="question.kp" class="edu-quiz-review-kp">📌 {{ question.kp }}</span>
					</div>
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
							{{ active.attempt === 2 ? "🔄 认真订正成功！+50 元订正奖励已到账，可以掷骰子了" : "✅ 回答正确！+100 元已到账（累计答对 " + currentCorrectTotal + " 题），可以掷骰子了" }}
							<div v-if="availableCardCount > 0" class="edu-pre-roll-question">
								你有 {{ availableCardCount }} 张道具卡 / 机会卡，要先使用吗？
							</div>
							<div class="edu-pre-roll-actions">
								<button v-if="availableCardCount > 0" type="button" class="edu-feedback-btn" @click="handleClickedCorrect">先用卡</button>
								<button type="button" class="edu-feedback-btn" @click="handleRollDice">
									{{ availableCardCount > 0 ? "不用卡，掷骰子" : "掷骰子" }}
								</button>
							</div>
						</template>
						<template v-else>
							❌ 回答错误，正确答案：{{ question.answer }}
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
	width: min(42rem, 94vw);
	max-height: 92vh;
	overflow-y: auto;
	border-radius: 1.1rem;
	background: #fffdf5;
	border: 0.25rem solid var(--fp-color-primary, #3b5bdb);
	box-shadow: 0 1rem 2.5rem rgba(15, 23, 42, 0.35);
	padding: 1.1rem 1.35rem 1.2rem;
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
		font-size: 1.08rem;
		color: var(--fp-color-primary, #3b5bdb);
	}

	.edu-quiz-scope {
		font-size: 0.92rem;
		color: #6b7280;
		background: rgba(59, 91, 219, 0.08);
		border-radius: 0.4rem;
		padding: 0.15rem 0.45rem;
		white-space: nowrap;
	}
}

.edu-quiz-player {
	display: flex;
	align-items: baseline;
	justify-content: center;
	gap: 0.35rem;
	margin-bottom: 0.5rem;
	padding: 0.45rem 0.6rem;
	border-radius: 0.6rem;
	background: rgba(59, 91, 219, 0.1);
	border: 0.125rem solid rgba(59, 91, 219, 0.35);

	.edu-quiz-player-label {
		font-size: 1.1rem;
		font-weight: 700;
		color: #374151;
	}

	.edu-quiz-player-name {
		font-size: 1.55rem;
		font-weight: 900;
		color: var(--fp-color-primary, #3b5bdb);
		line-height: 1.2;
	}
}

.edu-quiz-countdown {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 0.3rem 0.5rem;
	margin-bottom: 0.55rem;
	padding: 0.4rem 0.6rem;
	border-radius: 0.55rem;
	background: rgba(59, 91, 219, 0.1);
	border: 0.125rem solid rgba(59, 91, 219, 0.3);
	color: #3730a3;
	font-size: 1.15rem;
	font-weight: 700;

	&.is-urgent {
		background: rgba(220, 38, 38, 0.12);
		border-color: rgba(220, 38, 38, 0.35);
		color: #b91c1c;
	}

	.edu-quiz-countdown-clock {
		font-size: 1.2rem;
	}

	.edu-quiz-countdown-tip {
		font-size: 0.95rem;
		font-weight: 600;
		opacity: 0.85;
	}
}

.edu-quiz-rule {
	font-size: 1.05rem;
	color: #b45309;
	background: rgba(245, 158, 11, 0.12);
	border-radius: 0.4rem;
	padding: 0.25rem 0.5rem;
	margin-bottom: 0.6rem;
}

.edu-quiz-review-hint {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.35rem;
	font-size: 0.95rem;
	line-height: 1.5;
	color: #166534;
	background: rgba(34, 197, 94, 0.12);
	border: 1px solid rgba(34, 197, 94, 0.3);
	border-radius: 0.4rem;
	padding: 0.35rem 0.55rem;
	margin-bottom: 0.6rem;

	.edu-quiz-review-label {
		font-weight: 700;
	}

	.edu-quiz-review-kp {
		color: #15803d;
		font-size: 0.85rem;
	}
}

.edu-quiz-passage {
	white-space: pre-wrap;
	font-size: 1rem;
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
	font-size: 0.95rem;
	color: #6b7280;
	margin-bottom: 0.2rem;
}

.edu-quiz-text {
	font-size: 1.45rem;
	font-weight: 700;
	line-height: 1.5;
	white-space: pre-wrap;
	margin-bottom: 0.8rem;
}

.edu-quiz-options {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
	gap: 0.5rem;
}

.edu-option {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	min-height: 3.6rem;
	padding: 0.7rem 0.8rem;
	border-radius: 0.75rem;
	border: 0.15rem solid #d1d5db;
	background: #fff;
	color: #1f2937;
	font-size: 1.22rem;
	line-height: 1.38;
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
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 1rem;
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

.edu-quiz-reward {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 0.25rem 0.6rem;
	margin-bottom: 0.5rem;
	padding: 0.3rem 0.55rem;
	border-radius: 0.55rem;
	background: rgba(254, 243, 199, 0.8);
	border: 0.08rem dashed rgba(217, 119, 6, 0.4);
	font-size: 0.96rem;
	font-weight: 600;
	color: #92400e;

	&.is-retry {
		background: rgba(224, 242, 254, 0.85);
		border-color: rgba(2, 132, 199, 0.35);
		color: #075985;
	}

	.edu-quiz-reward-streak {
		color: #b91c1c;
		font-weight: 800;
	}
}

.edu-quiz-feedback {
	margin-top: 0.8rem;
	font-size: 1.08rem;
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
		font-size: 1rem;
		font-weight: 400;
		color: #6b7280;
	}

	.edu-quiz-ok-tip {
		margin-top: 0.2rem;
		font-size: 1rem;
		font-weight: 400;
		color: #6b7280;
	}
}

.edu-feedback-btn {
	margin-left: 0.5rem;
	min-height: 3.6rem;
	padding: 0.65rem 1.35rem;
	border: none;
	border-radius: 0.6rem;
	background: var(--fp-color-primary, #3b5bdb);
	color: #fff;
	font-size: 1.2rem;
	font-weight: 700;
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

.edu-pre-roll-question {
	margin-top: 0.5rem;
	font-size: max(1rem, 16px);
}

.edu-pre-roll-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 0.5rem;
	margin-top: 0.5rem;

	.edu-feedback-btn {
		flex: 1 1 144px;
		min-width: 0;
		min-height: max(3.6rem, 44px);
		margin: 0;
		font-size: max(1.2rem, 16px);
	}
}

.edu-wrong-card {
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
	gap: 0.35rem;
	padding: 1.6rem 1.4rem 1.4rem;
	border-color: #dc2626;
	background: #fff7f7;
	animation: edu-wrong-pop 0.22s ease-out;
}

@keyframes edu-wrong-pop {
	0% {
		transform: scale(0.82);
		opacity: 0;
	}

	70% {
		transform: scale(1.04);
		opacity: 1;
	}

	100% {
		transform: scale(1);
		opacity: 1;
	}
}

.edu-wrong-emoji {
	font-size: 4.2rem;
	line-height: 1;
}

.edu-wrong-title {
	font-size: 2.1rem;
	font-weight: 800;
	color: #dc2626;
	line-height: 1.2;
}

.edu-wrong-who {
	font-size: 1.15rem;
	font-weight: 700;
	color: #6b7280;
}

.edu-wrong-main {
	font-size: 1.8rem;
	font-weight: 800;
	color: #b91c1c;
	line-height: 1.3;
}

.edu-wrong-sub {
	font-size: 1.02rem;
	color: #6b7280;
	margin-top: 0.1rem;
}

.edu-wrong-answer {
	width: 100%;
	box-sizing: border-box;
	margin-top: 0.9rem;
	padding: 0.75rem 0.9rem;
	border-radius: 0.7rem;
	background: #ecfdf5;
	border: 0.125rem solid #16a34a;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.25rem;

	.edu-wrong-answer-label {
		font-size: 0.9rem;
		font-weight: 700;
		color: #15803d;
	}

	.edu-wrong-answer-text {
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1.35;
		color: #166534;
	}

	.edu-wrong-tip {
		font-size: 0.92rem;
		line-height: 1.45;
		color: #4b5563;
	}
}

.edu-wrong-review {
	width: 100%;
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	text-align: left;
	background: #ffffff;
	border: 0.08rem solid #fecaca;
	border-radius: 0.75rem;
	padding: 0.65rem 0.75rem;
	box-sizing: border-box;

	.edu-wrong-question {
		font-size: 1.1rem;
		font-weight: 800;
		color: #1f2937;
		line-height: 1.45;
		white-space: pre-wrap;
	}

	.edu-wrong-row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.edu-wrong-row-label {
		font-size: 0.85rem;
		font-weight: 700;
		color: #4b5563;
		background: #f3f4f6;
		border-radius: 0.4rem;
		padding: 0.1rem 0.45rem;
	}

	.edu-wrong-mine {
		font-size: 1rem;
		font-weight: 700;
		color: #b91c1c;
		text-decoration: line-through;
	}

	.edu-wrong-answer-text {
		font-size: 1.15rem;
		font-weight: 900;
		color: #15803d;
	}

	.edu-wrong-kp {
		font-size: 0.95rem;
		font-weight: 600;
		color: #1d4ed8;
	}

	.edu-wrong-tip {
		font-size: 0.95rem;
		color: #4b5563;
		line-height: 1.45;
		white-space: pre-wrap;
	}
}

.edu-wrong-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 0.55rem;
	width: 100%;
	margin-top: 0.35rem;

	button {
		flex: 1 1 9.5rem;
		min-height: 3.5rem;
		padding: 0.7rem 0.6rem;
		border-radius: 0.8rem;
		font-size: 1.18rem;
		font-weight: 800;
		cursor: pointer;
		transition: opacity 0.15s ease, transform 0.12s ease;

		&:active {
			transform: scale(0.98);
		}
	}
}

.edu-wrong-retry {
	border: none;
	background: #16a34a;
	color: #fff;

	&:disabled {
		opacity: 0.7;
		cursor: progress;
	}
}

.edu-wrong-confirm {
	border: 0.14rem solid #fca5a5;
	background: #fff;
	color: #b91c1c;

	&:hover {
		background: #fef2f2;
	}
}

.edu-wrong-hint {
	font-size: 0.9rem;
	color: #6b7280;
}
</style>
