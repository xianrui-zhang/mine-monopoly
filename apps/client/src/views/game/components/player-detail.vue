<script setup lang="ts">
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import { __PROTOCOL__ } from "@src/../global.config";
import { computed, ref } from "vue";
import BuffItem from "./buff-item.vue";
import { PlayerInfo } from "@mine-monopoly/types";
import { useRoomInfo } from "@src/store";
import { useGameData } from "@src/store/game";
import UiRenderer from "@src/components/utils/ui-renderer/ui-renderer.vue";

const props = defineProps<{
	player: PlayerInfo;
}>();

const playersPropertyies = computed(() => {
	return useGameData().properties.filter((property) => {
		return property.owner && property.owner.userId === props.player.id;
	});
});

const avatarSrc = computed(() => {
	return props.player.user.avatar || "";
});

const chanceCardVisible = computed(() => {
	return useRoomInfo().gameSetting.chanceCardVisible;
});

/** 状态效果说明开关（点「？」展开/收起） */
const buffHelpVisible = ref(false);
</script>

<template>
	<div class="player-detail">
		<div class="info" v-if="player">
			<div class="user-properties">
				<div class="user">
					<div class="avatar">
						<img v-if="avatarSrc" :src="avatarSrc" />
						<FontAwesomeIcon v-else :style="{ color: player.user.color }" icon="gamepad" />
					</div>
					<div class="text" :style="{ color: player.user.color }">
						<UiRenderer :schema="player.infoDisplay" :context="{ player, exportData: useGameData().exportData }" />
					</div>
				</div>
				<div class="properyies-container">
					<div class="label">
						<FontAwesomeIcon icon="house" />
						地产 ({{ playersPropertyies.length }}处)
					</div>
					<div class="properyies-list">
						<div class="property-item" v-for="property in playersPropertyies" :key="property.id">
							<div class="name">{{ property.name }}</div>
							<div class="level">LV {{ property.level }}</div>
						</div>
					</div>
				</div>
			</div>

			<div class="buff-container">
				<div class="label">
					<FontAwesomeIcon icon="book-tanakh" />
					BUFF (持续状态效果)
					<button
						type="button"
						class="buff-help-btn"
						title="状态效果说明"
						@click="buffHelpVisible = !buffHelpVisible"
					>
						？
					</button>
				</div>
				<div class="buff-list">
					<div v-if="buffHelpVisible" class="buff-help-tip">
						💡 状态效果会显示在玩家头顶，回合结束自动倒计时：
						<br />💰 财神＝收钱翻倍且免过路费　🏯 土地神＝免过路费
						<br />👼 天使＝付钱减半　⛈️ 乌云 / 🌧️ 衰神＝支出变多或收钱变少
						<br />💣 定时炸弹＝几回合后爆炸损失金币
					</div>
					<BuffItem :buff="buff" v-for="buff in player.buff" :key="buff.id" />
				</div>
			</div>
		</div>
	</div>
</template>

<style lang="scss" scoped>
@use "@src/assets/variables" as *;
@use "@mine-monopoly/style/variables" as fp;

.player-detail {
	width: 100%;
	height: 100%;
	padding: 1rem;
	display: flex;

	& > .info {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1.2rem;

		& > .user-properties {
			display: flex;
			align-self: stretch;
			align-items: center;
			justify-content: space-between;
			flex-direction: column;
			gap: 1.2rem;

			& > .user {
				@include felt-patch(#fff6d9);
				width: 100%;
				display: flex;
				align-items: center;
				justify-content: space-around;
				gap: 0.8rem;
				padding-left: 1.5rem;
				padding-right: 1.5rem;

				& > .text {
					flex: 1;
					display: flex;
					flex-direction: column;
					font-size: 1.3rem;
					text-align: center;
					border-radius: 1.4rem;
					margin: auto;
				}

				& > .avatar {
					$avatar_size: 5rem;

					color: #ffffff;
					width: $avatar_size;
					height: $avatar_size;
					font-size: 2.5rem;
					text-align: center;
					border-radius: 50%;
					border: 0.2rem solid #ffffff;
					overflow: hidden;
					box-shadow: var(--fp-shadow-md);
					position: relative;
					display: flex;
					justify-content: center;
					align-items: center;
					background-color: rgba(255, 255, 255, 0.75);

					& > img {
						width: $avatar_size;
						height: $avatar_size;
						object-fit: contain;
					}
				}
			}

			& > .properyies-container {
				@include felt-patch(#fff6d9);
				flex: 1;
				width: 20rem;
				display: flex;
				flex-direction: column;
				border-radius: 1.2rem;
				box-sizing: border-box;
				position: relative;

				& > .properyies-list {
					padding: 1.8rem 1rem;
					flex: 1;
					display: flex;
					flex-direction: column;
					align-items: center;
					overflow-y: auto;
					gap: 0.7rem;

					& > .property-item {
						width: 100%;
						display: flex;
						justify-content: space-between;
						align-items: center;
						padding: 0.6rem 1.4rem;
						border-radius: 0.4rem;
						box-shadow: var(--fp-shadow-md);
						box-sizing: border-box;
						background-color: #ffffff;

						& > .name {
							color: var(--fp-color-secondary);
						}

						& > .level {
							color: var(--fp-color-primary);
						}
					}
				}
			}
		}

		& > .buff-container {
			@include felt-patch(#fff6d9);
			flex: 1;
			height: 100%;
			width: 100%;
			display: flex;
			flex-direction: column;
			border-radius: 1.2rem;
			box-sizing: border-box;

			& > .buff-list {
				padding: 1.2rem;
				padding-top: 2rem;
				flex: 1;
				display: flex;
				flex-direction: column;
				align-items: center;
				overflow-y: auto;
				gap: 0.7rem;
			}
		}
	}
}
.label {
	position: absolute;
	padding: 0.5rem 0.7rem;
	top: -0.8rem;
	left: 0.6rem;
	margin: 0;
	z-index: 1000;
	background-color: var(--fp-color-tertiary);
	background-image: var(--fp-texture-felt);
	border-radius: 0.5rem;
	color: #ffffff;
	box-shadow: var(--fp-shadow-depth);
}

.buff-help-btn {
	margin-left: 0.35rem;
	width: 1.5rem;
	height: 1.5rem;
	border-radius: 50%;
	border: 0.08rem solid rgba(255, 255, 255, 0.8);
	background: #ffffff;
	color: #b45309;
	font-size: 0.85rem;
	font-weight: 900;
	line-height: 1;
	cursor: pointer;
	vertical-align: middle;
}

.buff-help-tip {
	width: 100%;
	font-size: 0.86rem;
	line-height: 1.55;
	text-align: left;
	color: #075985;
	background: rgba(224, 242, 254, 0.9);
	border: 0.08rem dashed rgba(2, 132, 199, 0.45);
	border-radius: 0.5rem;
	padding: 0.4rem 0.55rem;
	box-sizing: border-box;
}
</style>
