<script setup lang="ts">
import { ref } from "vue";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import { faBookOpen } from "@fortawesome/free-solid-svg-icons";
import { useUserInfo } from "@src/store";
import WrongBookDialog from "@src/components/common/wrong-book-dialog.vue";
import HeroTitle from "@src/components/hero-title";
import router from "@src/router";

function readGuest(): { username?: string; userId?: string } {
	try {
		return JSON.parse(localStorage.getItem("user") || "{}") ?? {};
	} catch {
		return {};
	}
}

const savedGuest = readGuest();
const username = ref(typeof savedGuest.username === "string" ? savedGuest.username : "");
const creating = ref(false);
const error = ref("");
const wrongBookVisible = ref(false);

async function createParty() {
	const name = username.value.trim();
	if (!name || creating.value) {
		if (!name) error.value = "请输入你的名字";
		return;
	}
	creating.value = true;
	error.value = "";
	try {
		const [{ useMonopolyClient }, config] = await Promise.all([
			import("@src/core/monopoly-client/MonopolyClient"),
			import("@src/../global.config"),
		]);
		const guest = {
			userId: typeof savedGuest.userId === "string" && savedGuest.userId.startsWith("temp-player-")
				? savedGuest.userId : "temp-player-" + crypto.randomUUID(),
			username: name,
			useraccount: "",
			avatar: "",
			color: "",
		};
		useUserInfo().$patch(guest);
		try {
			localStorage.removeItem("token");
			localStorage.removeItem("refreshToken");
			localStorage.setItem("user", JSON.stringify(guest));
		} catch {
			// 浏览器禁用存储时仍可开始本地派对。
		}
		const client = useMonopolyClient() ?? await useMonopolyClient({
			iceServer: { host: config.__FATPAPER_HOST__, port: config.__ICE_SERVER_PORT__ },
		});
		await client.createLocalParty(name);
		await router.push({ name: "room" });
	} catch (cause) {
		error.value = cause instanceof Error ? cause.message : "创建本地派对失败";
	} finally {
		creating.value = false;
	}
}
</script>

<template>
	<div class="guest-page">
		<HeroTitle text="苒妞大富翁" :animate="false" />
		<section class="guest-panel">
			<h1>游客模式</h1>
			<p>无需账号，在这台设备上和朋友一起玩。</p>
			<form @submit.prevent="createParty">
				<label for="guest-name">你的名字</label>
				<input id="guest-name" v-model="username" placeholder="输入名字" autocomplete="nickname" :disabled="creating" />
				<button type="submit" :disabled="creating">{{ creating ? "正在创建派对…" : "开始本地派对" }}</button>
				<p v-if="error" class="guest-error" role="alert">{{ error }}</p>
			</form>
			<button type="button" class="wrong-book-entry btn-small" @click="wrongBookVisible = true">
				<FontAwesomeIcon :icon="faBookOpen" /> 错题本
			</button>
		</section>
		<WrongBookDialog v-model:visible="wrongBookVisible" />
	</div>
</template>

<style lang="scss" scoped>
@use "@src/assets/variables" as *;

.guest-page {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 1rem;
	width: 100%;
}

.guest-panel {
	@include felt-patch(#ffedb7);
	width: min(90%, 28rem);
	padding: 1.5rem;
	border-radius: 2rem;

	h1 { margin: 0 0 0.5rem; }
	form { display: flex; flex-direction: column; gap: 0.75rem; }
	input, button { min-height: 3rem; font-size: 1.2rem; }
	input { padding: 0.5rem; }
	.guest-error { margin: 0; }
	.wrong-book-entry { width: 100%; margin-top: 0.75rem; }
}
</style>
