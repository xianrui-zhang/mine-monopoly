<script setup lang="ts">
import { ref, watch, computed, nextTick } from "vue";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import { useGameLog } from "@src/store";
import GameLogItem from "./components/game-log-item.vue";

const gameLogStore = useGameLog();
const gameLogList = gameLogStore.gameLogQueue;
const isGameLogShow = computed(() => gameLogStore.visible);

watch(gameLogList, () => {
	nextTick(() => {
		const container = document.querySelector(".game_log_content-container");
		if (container) {
			container.scrollTop = container.scrollHeight;
		}
	});
});

const containerVisible = computed(() => isGameLogShow.value);

function handleGameLogShow() {
	const gameLogStore = useGameLog();
	gameLogStore.visible = !gameLogStore.visible;
}

function handleHideContainer() {
	useGameLog().visible = false;
}
</script>

<template>
	<div class="chat_log">
		<div class="container" :style="{ height: containerVisible ? '18rem' : '0' }">
			<div class="chat-container">
				<button class="button btn-small" @click="handleGameLogShow">
					<FontAwesomeIcon icon="book" style="margin-right: 0.3rem" />
					游戏记录
				</button>

				<button v-show="containerVisible" class="button btn-small" @click="handleHideContainer">
					<FontAwesomeIcon icon="angle-down" style="font-size: 1.2rem" />
				</button>

				<div class="containers">
					<div v-show="isGameLogShow" class="game_log_main-container">
						<div class="game_log_content-container">
							<TransitionGroup name="list">
								<GameLogItem v-for="log in gameLogList" :key="log.id" :game-log="log" />
							</TransitionGroup>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>

<style lang="scss" scoped>
.list-enter-active,
.list-leave-active {
	transition: all 0.5s ease;
}

.list-enter-from,
.list-leave-to {
	opacity: 0;
	transform: translateX(1.875rem);
}

.chat_log {
	position: absolute;
	bottom: 0;
	left: 0.5rem;
	z-index: var(--z-chat-log);
	width: 23rem;
	display: flex;
	flex-direction: column;
	box-sizing: border-box;

	.container {
		position: relative;

		.chat-container {
			position: absolute;
			transform: translateY(-100%);
			width: 100%;
			pointer-events: none;
		}
	}

	.button {
		width: fit-content;
		padding: 0.4rem 1.2rem;
		font-size: 0.8rem;
		box-shadow: var(--fp-shadow-md);
		text-align: center;
		color: var(--fp-color-text-white);
		border-radius: 0.5rem 0.5rem 0 0;
		pointer-events: auto;
		margin-right: 0.3rem;
		margin-bottom: 0;
	}

	.containers {
		height: 0;
		.game_log_main-container {
			display: flex;
			height: 18rem;
			flex-direction: column;
			box-shadow: var(--fp-shadow-md-dark);
			border-radius: 0 1rem 0 0;
			background-color: rgba($color: #ffffff, $alpha: 0.9);
			overflow: hidden;
			pointer-events: auto;

			.game_log_content-container {
				flex: 1;
				width: 100%;
				padding: 0.6rem;
				box-sizing: border-box;
				overflow-y: scroll;
				overflow-x: hidden;
				backdrop-filter: blur(0.13rem);
			}
		}
	}
}
</style>
