<script setup lang="ts">
import { onMounted, computed, ref, nextTick } from "vue";
import { useUserInfo, useLoading } from "@src/store";
import userCard from "@src/components/common/user-card.vue";
import router from "@src/router";
import { FPMessage } from "@mine-monopoly/ui";
import LoginExtra from "@src/views/login/components/login-extra.vue";
import PartyModePanel from "./components/party-mode-panel.vue";
import { ensureValidAuth } from "@src/utils/api";
import { useResourceStore } from "@src/store/game";
import FpErrorBoundary from "@src/components/utils/fp-error-boundary/index.vue";
import HeroTitle from "@src/components/hero-title";
import WrongBookDialog from "@src/components/common/wrong-book-dialog.vue";
import gsap from "gsap";

const userInfoStore = useUserInfo();

const user = computed(() => userInfoStore);
const roomRouterRef = ref<HTMLElement | null>(null);

onMounted(async () => {
	// 入场动画
	nextTick(() => {
		if (!roomRouterRef.value) return;

		const userContainer = roomRouterRef.value.querySelector(".user-container");
		const joinRoom = roomRouterRef.value.querySelector(".right-container");

		if (!userContainer || !joinRoom) return;

		// 左右面板并行入场，右侧稍后 0.08 秒跟进，避免出现明显空档。
		const tl = gsap.timeline({ defaults: { ease: "back.out(1.5)" } });
		tl.fromTo(userContainer, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.36 })
			.fromTo(
				userContainer.querySelectorAll(":scope > *"),
				{ y: 20, opacity: 0 },
				{ y: 0, opacity: 1, stagger: 0.1, duration: 0.3 },
				0.12,
			)
			.fromTo(joinRoom, { scale: 0.84, y: 12, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.32 }, 0.08)
			.fromTo(
				joinRoom.querySelectorAll(":scope > *"),
				{ y: 20, opacity: 0 },
				{ y: 0, opacity: 1, stagger: 0.1, duration: 0.28 },
				0.2,
			);
	});
	// 清除缓存
	useResourceStore().clear();
	if (!userInfoStore.hasUserInfo()) {
		useLoading().showLoading("读取用户信息中");
		let token = localStorage.getItem("token") || "";
		if (token) {
			//账号登录 先尝试刷新 token，避免过期导致 401 重复提示
			const userData = await ensureValidAuth();
			if (userData) {
				const { id: userId, useraccount, username, avatar, color } = userData;
				const userInfoStore = useUserInfo();
				userInfoStore.$patch({ userId, useraccount, username, avatar, color });
				useLoading().hideLoading();
				return;
			} else {
				useLoading().hideLoading();
				handleLogout();
				return;
			}
		}
		let userInfo = localStorage.getItem("user") || "";
		if (userInfo) {
			//游客登录
			try {
				const { userId, useraccount = "", username, avatar = "", color } = JSON.parse(userInfo);
				const userInfoStore = useUserInfo();
				userInfoStore.$patch({ userId, useraccount, username, avatar, color });
				useLoading().hideLoading();
				return;
			} catch (e: any) {
				FPMessage({ type: "error", message: "读取用户信息失败, 请重新进行游客登记" });
				handleLogout();
			}
		}
		handleLogout();
	}
});

function handleLogout() {
	localStorage.removeItem("token");
	localStorage.removeItem("user");
	router.replace({ name: "login" });
}

/** 大厅即可查看错题本（无需等待结算） */
const wrongBookVisible = ref(false);
</script>

<template>
	<FpErrorBoundary>
		<LoginExtra></LoginExtra>
		<div class="hall-page">
			<HeroTitle text="苒妞大富翁" />
			<div class="room-router" ref="roomRouterRef">
				<div class="user-container">
					<userCard :avatar="user.avatar" :username="user.username" :color="user.color" />

					<div class="side-bar">
						<button class="wrong-book-entry btn-small" @click="wrongBookVisible = true">📕 错题本</button>
						<button class="quit btn-small" @click="handleLogout">登出</button>
					</div>
				</div>
				<div class="right-container">
					<PartyModePanel />
				</div>
			</div>
		</div>
		<WrongBookDialog v-model:visible="wrongBookVisible" />
	</FpErrorBoundary>
</template>

<style lang="scss" scoped>
@use "@src/assets/variables" as *;
@use "@mine-monopoly/style/variables" as fp;
.hall-page {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	justify-content: space-around;
	align-items: center;

	.room-router {
		flex: 1;
		width: 100%;
		display: flex;
		justify-content: center;
		align-items: center;
		margin-bottom: 5rem;
	}

	.user-container {
		width: 18rem;
		height: 7.5rem;
		margin-right: 0.7rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		position: relative;

		& > .side-bar {
			position: absolute;
			right: 0.3rem;
			top: 0.3rem;
			display: flex;
			flex-direction: column;
			align-items: center;

			& > button {
				width: 100%;
				height: 1.8rem;
				border-radius: 0.6rem 0.8rem 0.6rem 0.6rem;
				font-size: 0.8rem;
				padding: 0 0.8rem;
				z-index: 10;
			}
		}
	}

	.right-container {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
	}
}
</style>
