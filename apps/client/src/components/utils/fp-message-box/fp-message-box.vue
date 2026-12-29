<script setup lang="ts">
import { ref, VNode, isVNode, computed, onMounted, onBeforeUnmount } from "vue";
import FpDialog from "../fp-dialog/fp-dialog.vue";
import { UISchema, FormSchema } from "@mine-monopoly/types";
import UiRenderer from "../ui-renderer/ui-renderer.vue";
import CustomForm from "../custom-form/index.vue";
import { useGameData } from "@src/store/game";
import { useUtil } from "@src/store";
import { parseRichText } from "@mine-monopoly/utils";

export interface Props {
	title?: string;
	content?: string | VNode | (() => VNode) | UISchema;
	form?: FormSchema[];
	confirmText?: string;
	cancelText?: string;
	showCancel?: boolean;
	/** 超时时间（秒）：在弹窗内展示倒计时，帮助小朋友把握时间 */
	timeoutSeconds?: number;
	timeoutId?: string;
	/** 超时结果说明 */
	timeoutHint?: string;
}

const props = withDefaults(defineProps<Props>(), {
	title: "提示",
	confirmText: "确认",
	cancelText: "",
});

const mountedAt = Date.now();
const utilStore = useUtil();
const now = ref(Date.now());
let countdownTimer: number | undefined;
const remainingSeconds = computed(() => {
	if (!props.timeoutSeconds || props.timeoutSeconds <= 0) return null;
	if (props.timeoutId) {
		return utilStore.waitingFor.timeoutId === props.timeoutId
			? Math.max(0, Math.min(props.timeoutSeconds, utilStore.waitingFor.remainingTime))
			: props.timeoutSeconds;
	}
	return Math.max(0, Math.ceil(props.timeoutSeconds - (now.value - mountedAt) / 1000));
});
onMounted(() => {
	if (props.timeoutSeconds && props.timeoutSeconds > 0) {
		countdownTimer = window.setInterval(() => {
			now.value = Date.now();
		}, 250);
	}
});
onBeforeUnmount(() => {
	if (countdownTimer !== undefined) window.clearInterval(countdownTimer);
});

const emits = defineEmits<{
	confirm: [data?: any]; // 修改为支持传递数据
	cancel: [];
	close: [];
}>();

// 解析富文本内容
const parsedContent = computed(() => {
	if (typeof props.content === "string") {
		return parseRichText(props.content);
	}
	return props.content;
});

const formData = ref<Record<string, any>>({}); // 存储表单数据

// 监听表单数据变化（由 UiRenderer 或 CustomForm 触发）
const handleFormChange = (data: Record<string, any>) => {
	formData.value = data;
};

const visible = ref(false);

const open = () => {
	visible.value = true;
};

defineExpose({ open });

const handleConfirm = () => {
	// 检查是否有表单数据
	// 优先检查 props.form，其次检查 props.content 是否为 UISchema
	const hasForm = props.form || (props.content && typeof props.content === "object" && "type" in props.content);
	const dataToSubmit = hasForm ? formData.value : undefined;

	emits("confirm", dataToSubmit);
	visible.value = false;
};

const handleCancel = () => {
	emits("cancel");
	visible.value = false;
};

const handleDialogClose = () => {
	emits("close");
};
</script>

<template>
	<FpDialog
		v-model:visible="visible"
		:title="title"
		:hidden-footer="true"
		:append-to-body="true"
		style="min-width: 26rem; max-width: 90vw"
		@cancel="handleDialogClose"
	>
		<div class="message-content">
			<!-- 渲染 content -->
			<component v-if="isVNode(parsedContent)" :is="parsedContent" />
			<div v-else-if="typeof parsedContent === 'string'" v-html="parsedContent"></div>
			<UiRenderer
				v-else-if="parsedContent && typeof parsedContent === 'object' && 'type' in parsedContent"
				:context="useGameData().$state"
				:schema="parsedContent as UISchema"
				@update:model-value="handleFormChange"
			/>

			<!-- 渲染 form（如果有） -->
			<CustomForm
				v-if="form"
				:schema="form"
				submit-text=""
				@update:model-value="handleFormChange"
			/>
		</div>

		<div v-if="remainingSeconds !== null" class="message-timeout" :class="{ 'is-urgent': remainingSeconds <= 10 }">
			<span class="timeout-clock" aria-hidden="true">⏰</span>
			<span class="timeout-text">剩余 {{ remainingSeconds }} 秒</span>
			<span v-if="timeoutHint" class="timeout-hint">· {{ timeoutHint }}</span>
		</div>

		<div class="message-footer">
			<button v-if="cancelText" class="btn-cancel" @click="handleCancel">
				{{ cancelText }}
			</button>

			<button class="btn-confirm" @click="handleConfirm">
				{{ confirmText }}
			</button>
		</div>
	</FpDialog>
</template>

<style lang="scss" scoped>
.message-content {
	font-size: 1.05rem;
	color: var(--fp-color-text-regular, #333);
	line-height: 1.5;

	// 使用 pre-wrap 保留换行符和空格
	// white-space: pre-wrap;

	// 直接针对 UiRenderer 的文本节点设置样式
	// 使用 :deep() 穿透到子组件，并使用 !important 确保优先级
	// :deep(.ui-text-node) {
	// 	white-space: pre-wrap !important;
	// }

	// 确保所有子元素也继承 white-space
	:deep(*) {
		white-space: inherit;
	}

	// 在表单前添加 margin
	:deep(.custom-form) {
		margin-top: 1rem;
	}
}

.message-timeout {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 0.25rem;
	margin-top: 0.75rem;
	padding: 0.4rem 0.6rem;
	border-radius: 0.5rem;
	background: rgba(245, 158, 11, 0.14);
	color: #b45309;
	font-size: 0.95rem;
	font-weight: 700;

	&.is-urgent {
		background: rgba(220, 38, 38, 0.14);
		color: #b91c1c;
	}

	.timeout-hint {
		font-weight: 500;
		color: #7c5a26;
	}
	&.is-urgent .timeout-hint {
		color: #b91c1c;
	}
}

.message-footer {
	display: flex;
	justify-content: flex-end;
	gap: 0.8rem;
	margin-top: 0.75rem;

	button {
		min-height: 3.5rem;
		min-width: 6.6rem;
		padding: 0.6em 1.4em;
		border-radius: 0.55rem;
		font-size: 1.1rem;
		font-weight: 700;
		cursor: pointer;
		border: none;
		transition: filter 0.2s;

		&.btn-confirm {
			background-color: var(--fp-color-secondary);
			color: white;

			&:hover {
				filter: brightness(0.9);
			}
		}

		&.btn-cancel {
			border: 0.0625rem solid #b0b1b3;
			background-color: #ffffff;
			color: var(--fp-color-tertiary);
			border-color: var(--fp-color-tertiary);
			text-shadow: none;

			&:hover {
				filter: brightness(0.95);
			}
		}
	}
}
</style>
