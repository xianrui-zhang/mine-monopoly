<script setup lang="ts">
	import { computed } from "vue";
	import { useRoute } from "vue-router";
	import Ping from "./components/ping.vue";
	import Fps from "./components/fps.vue";
	import ConnectionMode from "./components/connection-mode.vue";
	import FullScreenButton from "./components/full-screen-button.vue";
	import SettingButton from "./components/setting-button.vue";
	import Help from "./components/help.vue";
	import CameraFocusButton from "./components/camera-focus-button.vue";
	import ViewModeButton from "./components/view-mode-button.vue";
	import MapInfoButton from "./components/map-info-button.vue";
	import SaveButton from "./components/save-button.vue";

	const router = useRoute();
	// 仅在游戏页面显示延迟/FPS/连接技术信息；房间页保持干净，避免孩子被调试信息干扰
	const showNetDebug = computed(() => router.name === "game");
</script>

<template>
	<div class="status-bar">
		<Ping v-if="showNetDebug" />
		<ConnectionMode v-if="showNetDebug" />
		<Fps v-if="showNetDebug" />
		<!-- <FullScreenButton /> -->
		<CameraFocusButton />
		<ViewModeButton />
		<MapInfoButton />
		<Help />
		<SaveButton />
		<SettingButton />
	</div>
</template>

<style lang="scss" scoped>
	.status-bar {
		position: absolute;
		top: 0;
		right: 0;
		display: flex;
		align-items: center;
		justify-content: space-around;
	  padding: .4rem;
	  gap: .6rem;
		z-index: var(--z-ui);
	}

	/* 窄屏下隐藏工具按钮的文字标签，只保留图标，避免状态栏溢出 */
	@media (max-width: 900px) {
		.status-bar :deep(.btn-text) {
			display: none;
		}
	}
</style>
