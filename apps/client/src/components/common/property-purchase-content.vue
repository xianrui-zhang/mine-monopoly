<script setup lang="ts">
import { computed } from "vue";
import type { PropertyInfo } from "@mine-monopoly/types";

const props = defineProps<{
	property: PropertyInfo;
	mode: "buy" | "upgrade";
}>();

const level = computed(() => Math.max(0, props.property.level || 0));
const maxLevel = computed(() => Math.max(level.value, props.property.maxLevel || 0));
const costList = computed(() => props.property.costList || []);
const currentToll = computed(() => costList.value[level.value] ?? 0);
const nextLevel = computed(() => Math.min(maxLevel.value, level.value + 1));
const nextToll = computed(() => costList.value[nextLevel.value] ?? currentToll.value);
const hasNextLevel = computed(() => nextLevel.value > level.value);
/** 预览展示的等级：买地看买下后的 Lv.0 空地，升级看升级后的等级 */
const previewLevel = computed(() => (props.mode === "upgrade" ? nextLevel.value : level.value));
const district = computed(() => props.property.district || null);
const tollSummary = computed(() =>
	costList.value.map((cost, index) => `LV${index} ${cost} 元`).join(" · "),
);
</script>

<template>
	<div class="purchase-card">
		<div class="purchase-hero">
			<!-- 程序化房屋预览：随等级变化的小房子 -->
			<svg class="house-preview" viewBox="0 0 220 132" role="img" aria-label="房屋预览">
				<defs>
					<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stop-color="#dbeafe" />
						<stop offset="100%" stop-color="#f0f9ff" />
					</linearGradient>
					<linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stop-color="#86efac" />
						<stop offset="100%" stop-color="#4ade80" />
					</linearGradient>
				</defs>
				<rect x="0" y="0" width="220" height="132" rx="16" fill="url(#sky)" />
				<circle cx="188" cy="24" r="12" fill="#fde047" opacity="0.9" />
				<ellipse cx="110" cy="126" rx="98" ry="24" fill="url(#grass)" />
				<!-- 空地：木牌 + 小草 -->
				<template v-if="previewLevel === 0">
					<g>
						<rect x="94" y="76" width="6" height="36" rx="2" fill="#92400e" />
						<rect x="70" y="56" width="54" height="28" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="3" />
						<text x="97" y="75" text-anchor="middle" font-size="14" font-weight="700" fill="#92400e">空地</text>
						<path d="M48 104 q6 -12 12 0 M160 102 q6 -12 12 0" stroke="#16a34a" stroke-width="3" fill="none" stroke-linecap="round" />
						<path d="M172 108 q4 -8 8 0 M36 110 q4 -8 8 0" stroke="#16a34a" stroke-width="2.5" fill="none" stroke-linecap="round" />
					</g>
				</template>
				<!-- 有房子：等级越高越豪华 -->
				<template v-else>
					<g>
						<!-- 烟囱 -->
						<rect v-if="previewLevel >= 2" x="136" y="36" width="12" height="26" rx="2" fill="#b45309" />
						<!-- 墙体 -->
						<rect x="64" y="72" width="92" height="42" rx="4" fill="#fde68a" stroke="#b45309" stroke-width="3" />
						<!-- 屋顶 -->
						<polygon v-if="previewLevel === 1" points="54,74 110,36 166,74" fill="#ef4444" stroke="#b91c1c" stroke-width="3" />
						<polygon v-else points="52,74 110,28 168,74" fill="#f97316" stroke="#c2410c" stroke-width="3" />
						<!-- 阁楼窗 -->
						<circle v-if="previewLevel >= 2" cx="110" cy="54" r="8" fill="#bae6fd" stroke="#c2410c" stroke-width="2.5" />
						<!-- 门窗 -->
						<rect x="98" y="88" width="24" height="26" rx="3" fill="#92400e" />
						<circle cx="117" cy="101" r="2.2" fill="#fde68a" />
						<rect x="74" y="84" width="18" height="16" rx="2" fill="#bae6fd" stroke="#b45309" stroke-width="2.5" />
						<rect x="128" y="84" width="18" height="16" rx="2" fill="#bae6fd" stroke="#b45309" stroke-width="2.5" />
						<!-- 豪华装饰 -->
						<template v-if="previewLevel >= 2">
							<circle cx="176" cy="96" r="12" fill="#22c55e" />
							<rect x="174" y="104" width="4" height="12" fill="#92400e" />
							<path d="M44 96 l0 -14 l14 4 l-14 4" fill="#ef4444" />
							<line x1="44" y1="82" x2="44" y2="114" stroke="#92400e" stroke-width="3" />
						</template>
						<template v-if="previewLevel >= 3">
							<!-- 小城堡塔楼 -->
							<rect x="40" y="60" width="22" height="54" rx="3" fill="#fde68a" stroke="#b45309" stroke-width="3" />
							<polygon points="36,60 51,38 66,60" fill="#ef4444" stroke="#b91c1c" stroke-width="3" />
							<rect x="47" y="70" width="8" height="12" rx="2" fill="#bae6fd" />
							<text x="188" y="70" font-size="20">✨</text>
						</template>
					</g>
				</template>
				<!-- 等级星星 -->
				<g v-if="previewLevel > 0">
					<text
						v-for="n in Math.min(previewLevel, 4)"
						:key="n"
						:x="22 + (n - 1) * 18"
						y="24"
						font-size="16"
					>⭐</text>
				</g>
			</svg>

			<div class="purchase-hero-text">
				<div class="purchase-name">{{ property.name }}</div>
				<div class="purchase-level">
					<template v-if="mode === 'upgrade'">
						LV {{ level }} <span class="arrow">➜</span> <b>LV {{ nextLevel }}</b>
					</template>
					<template v-else>
						买下后 <b>LV {{ level }}</b> · 最高可升到 LV {{ maxLevel }}
					</template>
				</div>
				<div class="purchase-caption">
					{{ mode === "upgrade" ? "升级后房子更大，过路费更高！" : "买下地皮，别人经过就要交过路费！" }}
				</div>
			</div>
		</div>

		<!-- 面向儿童的主信息：只突出「花多少钱 / 能收多少」 -->
		<div class="purchase-stats">
			<template v-if="mode === 'buy'">
				<div class="stat-card price">
					<span class="stat-label">💰 买下价格</span>
					<span class="stat-value">{{ property.sellCost }} 元</span>
				</div>
				<div class="stat-card earn">
					<span class="stat-label">🚶 别人经过要交</span>
					<span class="stat-value">{{ currentToll }} 元</span>
				</div>
				<div v-if="hasNextLevel" class="stat-card upgrade">
					<span class="stat-label">📈 升到 LV{{ nextLevel }} 后</span>
					<span class="stat-value">{{ nextToll }} 元</span>
				</div>
			</template>
			<template v-else>
				<div class="stat-card price">
					<span class="stat-label">💰 升级费用</span>
					<span class="stat-value">{{ property.buildCost }} 元</span>
				</div>
				<div class="stat-card earn">
					<span class="stat-label">🚶 升级后过路费</span>
					<span class="stat-value">{{ nextToll }} 元</span>
				</div>
				<div class="stat-card upgrade">
					<span class="stat-label">🏠 现在过路费</span>
					<span class="stat-value">{{ currentToll }} 元</span>
				</div>
			</template>
		</div>

		<div v-if="district" class="purchase-district" :class="{ 'is-monopoly': district.monopolyBonus }">
			<span>🏘 街区连锁：{{ district.name }}（共 {{ district.total }} 块）</span>
			<span v-if="district.monopolyBonus" class="monopoly-tag">🏆 已垄断 · 过路费 ×2</span>
			<span v-else class="district-tip">集齐整条街，过路费翻倍！</span>
		</div>

		<div v-if="costList.length > 0" class="purchase-detail">
			全部等级过路费：{{ tollSummary }}
		</div>
	</div>
</template>

<style lang="scss" scoped>
.purchase-card {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	width: 100%;
	min-width: min(30rem, 82vw);
	box-sizing: border-box;
}

.purchase-hero {
	display: flex;
	align-items: center;
	gap: 0.85rem;
}

.house-preview {
	flex: 0 0 auto;
	width: 9.5rem;
	height: 5.8rem;
	filter: drop-shadow(0 0.15rem 0.25rem rgba(0, 0, 0, 0.12));
}

.purchase-hero-text {
	display: flex;
	flex-direction: column;
	gap: 0.2rem;
	min-width: 0;

	.purchase-name {
		font-size: 1.25rem;
		font-weight: 800;
		color: #92400e;
		line-height: 1.25;
		word-break: break-word;
	}

	.purchase-level {
		font-size: 1rem;
		font-weight: 700;
		color: #374151;

		.arrow {
			color: #f59e0b;
			margin: 0 0.15rem;
		}

		b {
			color: var(--fp-color-primary, #ff8f00);
		}
	}

	.purchase-caption {
		font-size: 0.92rem;
		color: #6b7280;
		line-height: 1.35;
	}
}

.purchase-stats {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(7.6rem, 1fr));
	gap: 0.5rem;

	.stat-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		padding: 0.5rem 0.5rem 0.55rem;
		border-radius: 0.7rem;
		border: 0.125rem solid transparent;
		text-align: center;

		.stat-label {
			font-size: 0.86rem;
			font-weight: 600;
			color: #6b7280;
		}

		.stat-value {
			font-size: 1.28rem;
			font-weight: 800;
			color: #1f2937;
		}

		&.price {
			background: #fef3c7;
			border-color: #fcd34d;

			.stat-value {
				color: #b45309;
			}
		}

		&.earn {
			background: #dcfce7;
			border-color: #86efac;

			.stat-value {
				color: #15803d;
			}
		}

		&.upgrade {
			background: #e0f2fe;
			border-color: #7dd3fc;

			.stat-value {
				color: #0369a1;
			}
		}
	}
}

.purchase-district {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.3rem 0.6rem;
	padding: 0.45rem 0.65rem;
	border-radius: 0.6rem;
	background: rgba(255, 251, 235, 0.9);
	border: 0.08rem dashed rgba(180, 83, 9, 0.45);
	font-size: 0.92rem;
	font-weight: 700;
	color: #92400e;

	&.is-monopoly {
		background: linear-gradient(135deg, #fef3c7, #fde68a);
		border-style: solid;
		border-color: #f59e0b;
	}

	.monopoly-tag {
		color: #b45309;
	}

	.district-tip {
		font-size: 0.82rem;
		font-weight: 500;
		color: #7c5a26;
	}
}

.purchase-detail {
	font-size: 0.78rem;
	color: #9ca3af;
	text-align: center;
	line-height: 1.4;
}
</style>
