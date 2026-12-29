<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRoomInfo } from "@src/store";
import { useEduQuiz } from "@src/store/edu-quiz";

const GUIDE_SEEN_KEY = "mm_kids_guide_seen_v1";
const roomInfoStore = useRoomInfo();
const quizStore = useEduQuiz();
const visible = ref(false);

const targetMoney = computed(() => {
	const raw = roomInfoStore.gameSetting?.targetMoney?.value;
	const value = Number(raw);
	return Number.isFinite(value) && value > 0 ? value : 150000;
});

try {
	if (!localStorage.getItem(GUIDE_SEEN_KEY)) visible.value = true;
} catch {
	visible.value = true;
}

watch(visible, (value) => {
	quizStore.guideVisible = value;
}, { immediate: true, flush: "sync" });

onBeforeUnmount(() => {
	quizStore.guideVisible = false;
});

function handleClose() {
	visible.value = false;
	try {
		localStorage.setItem(GUIDE_SEEN_KEY, "1");
	} catch {
		/* 忽略存储异常 */
	}
}

defineExpose({
	open: () => {
		visible.value = true;
	},
});
</script>

<template>
	<Teleport to="body">
		<div v-if="visible" class="kids-guide-overlay" @click.self="handleClose">
			<div class="kids-guide-card" role="dialog" aria-modal="true" aria-label="新手引导">
				<div class="guide-title">🎮 欢迎来到大富翁小课堂！</div>
				<div class="guide-sub">开始前先记住这 3 件事～</div>

				<div class="guide-steps">
					<div class="guide-step">
						<div class="step-emoji" aria-hidden="true">🎯</div>
						<div class="step-text">
							<b>本局目标</b>
							<span>先赚到 {{ targetMoney }} 元，或者让其他玩家全部出局，就赢啦！</span>
						</div>
					</div>
					<div class="guide-step">
						<div class="step-emoji" aria-hidden="true">📖</div>
						<div class="step-text">
							<b>掷骰前先答题</b>
							<span>答对 <strong>+100 元</strong>，连对 3 题再奖 <strong>500 元</strong>！答错还能「再答一题」翻盘一次哦。</span>
						</div>
					</div>
					<div class="guide-step">
						<div class="step-emoji" aria-hidden="true">🎲</div>
						<div class="step-text">
							<b>出发赚钱</b>
							<span>点骰子走路，空地可以买下或拍卖；集齐整条街，过路费翻倍！</span>
						</div>
					</div>
				</div>

				<button type="button" class="guide-start-btn" @click="handleClose">我知道啦，开始玩！</button>
			</div>
		</div>
	</Teleport>
</template>

<style lang="scss" scoped>
.kids-guide-overlay {
	position: fixed;
	inset: 0;
	z-index: 10002;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 1.2rem;
	background: rgba(15, 23, 42, 0.55);
	backdrop-filter: blur(3px);
}

.kids-guide-card {
	width: min(38rem, 94vw);
	max-height: 92vh;
	overflow-y: auto;
	box-sizing: border-box;
	background: #fffdf5;
	border: 0.25rem solid var(--fp-color-primary, #ff8f00);
	border-radius: 1.1rem;
	box-shadow: 0 1rem 2.5rem rgba(15, 23, 42, 0.35);
	padding: 1.1rem 1.2rem 1.15rem;
	text-align: center;
	color: #1f2937;
}

.guide-title {
	font-size: 1.6rem;
	font-weight: 900;
	color: #92400e;
	line-height: 1.3;
}

.guide-sub {
	margin-top: 0.2rem;
	font-size: 1rem;
	color: #8a6a3a;
}

.guide-steps {
	display: flex;
	flex-direction: column;
	gap: 0.55rem;
	margin: 0.85rem 0 0.95rem;
	text-align: left;
}

.guide-step {
	display: flex;
	align-items: flex-start;
	gap: 0.65rem;
	background: #ffffff;
	border: 0.08rem solid rgba(180, 83, 9, 0.25);
	border-radius: 0.75rem;
	padding: 0.6rem 0.7rem;

	.step-emoji {
		flex: 0 0 auto;
		font-size: 1.9rem;
		line-height: 1.1;
	}

	.step-text {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;

		b {
			font-size: 1.08rem;
			color: #92400e;
		}

		span {
			font-size: 0.98rem;
			line-height: 1.5;
			color: #374151;

			strong {
				color: #b45309;
			}
		}
	}
}

.guide-start-btn {
	width: 100%;
	min-height: 3.6rem;
	border: none;
	border-radius: 0.8rem;
	background: var(--fp-color-primary, #ff8f00);
	color: #fff;
	font-size: 1.25rem;
	font-weight: 800;
	letter-spacing: 0.02em;
	cursor: pointer;
	transition: opacity 0.15s ease, transform 0.12s ease;

	&:hover {
		opacity: 0.92;
	}

	&:active {
		transform: scale(0.98);
	}
}
</style>
