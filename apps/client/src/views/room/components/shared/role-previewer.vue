<script setup lang="ts">
import { computed } from "vue";
import { RoleInRoom } from "@mine-monopoly/types";
import { getRoleShortSummary } from "@src/utils/role-summary";

const { role } = defineProps<{ role: RoleInRoom }>();
const emits = defineEmits<{ (e: "showDetail", role: RoleInRoom): void }>();

const roleImageUrl = computed(() => `${role.imageUrl}`);
const summary = computed(() => getRoleShortSummary({ name: role.name, description: role.description }));
</script>

<template>
	<div class="role-preview">
		<div class="role-info">
			<div class="role-top">
				<div class="name" :style="{ 'background-color': role.color }">{{ role.name }}</div>
				<button
					type="button"
					class="role-detail-btn"
					title="查看完整角色技能"
					aria-label="查看完整角色技能"
					@click.stop="emits('showDetail', role)"
				>
					？
				</button>
			</div>
			<div class="role-summary">
				<div class="summary-line">
					<span class="summary-icon" aria-hidden="true">⚡</span>
					<span class="summary-text">{{ summary.skill }}</span>
				</div>
				<div class="summary-line">
					<span class="summary-icon" aria-hidden="true">🎁</span>
					<span class="summary-text">{{ summary.bonus }}</span>
				</div>
			</div>
		</div>
		<div class="role-image-container">
			<img class="role-image" :src="roleImageUrl" />
		</div>
	</div>
</template>

<style lang="scss" scoped>
.role-preview {
	width: 20rem;
	height: 30rem;
	aspect-ratio: 0.75;
	border: 0.4rem solid #ffffff;
	border-radius: 1rem;
	box-sizing: border-box;
	overflow: hidden;
	position: relative;
	cursor: pointer;

	&:hover .role-detail-btn {
		transform: scale(1.06);
		background: #fff7e6;
	}
}
.role-info {
	position: absolute;
	width: 100%;
	height: 100%;
	left: 0;
	top: 0;
	z-index: 100;
	display: flex;
	flex-direction: column;
	justify-content: space-between;
	pointer-events: none;

	& > .role-top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.3rem;
		padding: 0.35rem 0.4rem 0 0;

		& > .name {
			width: max-content;
			display: inline-block;
			padding: 0.6em 1em;
			border-radius: 0 0.6em 0.6em 0.6em;
			background-color: var(--fp-color-secondary);
			color: var(--fp-color-text-white);
			text-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.3);
			pointer-events: auto;
			font-weight: 700;
		}

		& > .role-detail-btn {
			flex: 0 0 auto;
			width: 2.25rem;
			height: 2.25rem;
			border-radius: 50%;
			border: 0.14rem solid #ffffff;
			background: rgba(255, 255, 255, 0.92);
			color: #b45309;
			font-size: 1.1rem;
			font-weight: 900;
			line-height: 1;
			display: inline-flex;
			align-items: center;
			justify-content: center;
			cursor: pointer;
			pointer-events: auto;
			box-shadow: 0 0.12rem 0.3rem rgba(0, 0, 0, 0.25);
			transition: transform 0.12s ease, background 0.12s ease;
			z-index: 2;
		}
	}

	& > .role-summary {
		margin: 0.45rem 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 0.55rem;
		background: rgba(17, 24, 39, 0.62);
		color: #ffffff;
		display: flex;
		flex-direction: column;
		gap: 0.28rem;
		pointer-events: none;

		.summary-line {
			display: flex;
			align-items: flex-start;
			gap: 0.32rem;
			font-size: 0.86rem;
			line-height: 1.35;

			.summary-icon {
				flex: 0 0 auto;
				font-size: 0.92rem;
				line-height: 1.35;
			}

			.summary-text {
				flex: 1;
				min-width: 0;
				word-break: break-word;
			}
		}
	}
}
.role-image-container {
	width: 100%;
	height: 100%;
	display: flex;
	justify-content: center;
	align-items: center;
	background-color: #e4e4e4;
	padding: 1rem;
	box-sizing: border-box;

	.role-image {
		display: block;
		width: 100%;
		max-height: 100%;
		object-fit: contain;
		margin: auto;
	}
}
</style>
