<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { GameEventType, type FortuneCardNotice } from "@mine-monopoly/types";
import { useMonopolyClient } from "@src/core/monopoly-client/MonopolyClient";
import useEventBus from "@src/utils/event-bus";
import { useLocalParty } from "@src/store/local-party";
import { useEduQuiz } from "@src/store/edu-quiz";
import { useUtil } from "@src/store";

const localPartyStore = useLocalParty();
const quizStore = useEduQuiz();
const utilStore = useUtil();

const queue = ref<FortuneCardNotice[]>([]);
const current = ref<FortuneCardNotice | null>(null);
const entering = ref(false);
let closeTimer: number | undefined;

function ackCurrent() {
	const card = current.value;
	if (!card?.timeoutId || !card.waitForAck) return;
	try {
		useMonopolyClient().ackFortuneCard(card.timeoutId);
	} catch (error) {
		console.warn("[FortuneCard] 确认随机事件卡失败", error);
	}
}

function next() {
	window.clearTimeout(closeTimer);
	const item = queue.value.shift();
	current.value = item || null;
	if (!item) return;
	entering.value = true;
	window.setTimeout(() => {
		entering.value = false;
	}, 420);
	if (item.waitForAck) return;
	closeTimer = window.setTimeout(next, Math.max(1500, item.duration || 2800));
}

function handleFortuneTimeout(payload?: { timeoutId?: string }) {
	if (current.value?.timeoutId && payload?.timeoutId === current.value.timeoutId) next();
}

function handleFortuneCard(notice: FortuneCardNotice) {
	if (!notice || !notice.name) return;
	queue.value.push(notice);
	if (!current.value) next();
}

function dismiss() {
	if (!current.value) return;
	ackCurrent();
	next();
}

onMounted(() => {
	useEventBus().on("fortune-card", handleFortuneCard);
	useEventBus().on(GameEventType.TimeOut, handleFortuneTimeout);
});

onBeforeUnmount(() => {
	window.clearTimeout(closeTimer);
	useEventBus().remove("fortune-card", handleFortuneCard);
	useEventBus().remove(GameEventType.TimeOut, handleFortuneTimeout);
});
</script>

<template>
	<teleport to="body">
		<div
			v-if="current && !localPartyStore.handoffVisible && !quizStore.guideVisible && !utilStore.gamePaused"
			class="fortune-overlay"
			:class="`theme-${current.theme}`"
			role="status"
			aria-live="polite"
			@click="dismiss"
		>
			<div class="fortune-card" :class="{ 'is-entering': entering }" :style="{ '--card-color': current.color, '--card-accent': current.accent }">
				<div class="fortune-card-inner">
					<div class="fortune-banner">
						<span class="fortune-player">{{ current.playerName }}</span>
						<span class="fortune-tag" v-if="current.theme === 'blessing'">天降鸿运</span>
						<span class="fortune-tag" v-else-if="current.theme === 'curse'">霉运来袭</span>
						<span class="fortune-tag" v-else>随机事件</span>
					</div>
					<div class="fortune-emoji">{{ current.emoji }}</div>
					<div class="fortune-name">{{ current.name }}</div>
					<div class="fortune-desc">{{ current.description }}</div>
					<div class="fortune-effect">{{ current.effectText }}</div>
					<button
						v-if="current.waitForAck"
						type="button"
						class="fortune-confirm"
						@click.stop="dismiss"
					>
						我记住啦，继续
					</button>
					<div v-else class="fortune-hint">点击卡片关闭</div>
				</div>
			</div>
		</div>
	</teleport>
</template>

<style lang="scss" scoped>
.fortune-overlay {
	position: fixed;
	inset: 0;
	z-index: 10001;
	display: flex;
	align-items: center;
	justify-content: center;
	pointer-events: auto;
	background: radial-gradient(circle at center, rgba(255, 224, 130, 0.18), rgba(15, 23, 42, 0.35) 70%);
	cursor: pointer;
}

.fortune-overlay.theme-curse {
	background: radial-gradient(circle at center, rgba(100, 116, 139, 0.25), rgba(15, 23, 42, 0.5) 70%);
}

.fortune-card {
	position: relative;
	width: min(22rem, 88vw);
	padding: 0.65rem;
	border-radius: 1.3rem;
	background: linear-gradient(155deg, var(--card-accent), #fff 45%, var(--card-color));
	box-shadow: 0 1.4rem 3rem rgba(15, 23, 42, 0.45), 0 0 0 0.35rem var(--card-color), 0 0 2.5rem var(--card-color);
	transform: scale(0.4) rotateY(85deg) translateY(2rem);
	opacity: 0;
	transition: transform 0.42s cubic-bezier(0.22, 1.4, 0.36, 1), opacity 0.25s ease;

	&.is-entering {
		transform: scale(0.4) rotateY(85deg) translateY(2rem);
		opacity: 0;
	}

	&:not(.is-entering) {
		transform: scale(1) rotateY(0deg) translateY(0);
		opacity: 1;
	}

	.fortune-card-inner {
		border: 0.18rem dashed rgba(255, 255, 255, 0.85);
		border-radius: 0.9rem;
		padding: 1rem 1.1rem 0.8rem;
		text-align: center;
		color: #1f2937;
		background: rgba(255, 255, 255, 0.55);
	}
}

.fortune-banner {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	font-size: 0.82rem;
	font-weight: 700;
	color: var(--card-color);
	margin-bottom: 0.3rem;

	.fortune-player {
		background: var(--card-color);
		color: #fff;
		padding: 0.15rem 0.55rem;
		border-radius: 999px;
	}

	.fortune-tag {
		opacity: 0.9;
	}
}

.fortune-emoji {
	font-size: 4.5rem;
	line-height: 1.1;
	margin: 0.3rem 0;
	filter: drop-shadow(0 0.35rem 0.5rem rgba(0, 0, 0, 0.25));
	animation: float 1.8s ease-in-out infinite;
}

.fortune-name {
	font-size: 2rem;
	font-weight: 900;
	letter-spacing: 0.08rem;
	color: var(--card-color);
	text-shadow: 0 0.1rem 0 rgba(255, 255, 255, 0.9);
	margin-bottom: 0.3rem;
}

.fortune-desc {
	font-size: 1rem;
	color: #4b5563;
	margin-bottom: 0.6rem;
}

.fortune-effect {
	font-size: 1.1rem;
	font-weight: 700;
	line-height: 1.45;
	color: #111827;
	background: rgba(255, 255, 255, 0.8);
	border-radius: 0.6rem;
	padding: 0.5rem 0.65rem;
}

.fortune-confirm {
	width: 100%;
	margin-top: 0.7rem;
	padding: 0.7rem 1rem;
	border: none;
	border-radius: 0.8rem;
	background: var(--card-color);
	color: #fff;
	font-size: 1.15rem;
	font-weight: 800;
	letter-spacing: 0.04em;
	cursor: pointer;
	box-shadow: 0 0.35rem 0 rgba(0, 0, 0, 0.18);
	transition: transform 0.12s ease, opacity 0.15s ease;

	&:hover {
		opacity: 0.92;
	}

	&:active {
		transform: translateY(0.1rem) scale(0.99);
	}
}

.fortune-hint {
	margin-top: 0.55rem;
	font-size: 0.72rem;
	color: #9ca3af;
}

@keyframes float {
	0%,
	100% {
		transform: translateY(0) rotate(-3deg);
	}
	50% {
		transform: translateY(-0.35rem) rotate(3deg);
	}
}
</style>
