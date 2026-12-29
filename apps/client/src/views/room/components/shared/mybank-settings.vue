<script setup lang="ts">
import { computed, ref } from "vue";
import { FPMessage } from "@mine-monopoly/ui";
import { useEduQuiz } from "@src/store/edu-quiz";
import {
	EDU_GRADES,
	EDU_SUBJECTS,
	EDU_VOLUMES,
	configLabel,
	gradeLabel,
	hasSavedMyBankConfig,
	volumeLabel,
	type EduQuizQuestion,
} from "@src/utils/edu/mybank";
import type { EduSubject, EduVolume } from "edu-bank";

const quizStore = useEduQuiz();
const preview = ref<EduQuizQuestion | null>(null);
const scopeLabel = computed(() => configLabel(quizStore.config));
/** 首次进入：提示家长/孩子先选好年级和科目 */
const showGuide = ref(!hasSavedMyBankConfig());

function handleGuideDone() {
	// 调用任意 setter 即可把当前默认配置写入本地，作为「已经选过」的标记
	quizStore.setGrade(quizStore.grade);
	showGuide.value = false;
}

function handleSubjectChange(event: Event) {
	quizStore.setSubject((event.target as HTMLSelectElement).value as EduSubject);
	showGuide.value = false;
	preview.value = null;
}

function handleGradeChange(event: Event) {
	quizStore.setGrade(Number((event.target as HTMLSelectElement).value));
	showGuide.value = false;
	preview.value = null;
}

function handleVolumeChange(event: Event) {
	quizStore.setVolume((event.target as HTMLSelectElement).value as EduVolume);
	showGuide.value = false;
	preview.value = null;
}

function handlePreview() {
	try {
		preview.value = quizStore.previewQuestion();
	} catch (error) {
		preview.value = null;
		FPMessage({ type: "error", message: error instanceof Error ? error.message : "题库加载失败" });
	}
}
</script>

<template>
	<div class="mybank-settings" :class="{ 'is-first-visit': showGuide }">
		<div class="mybank-head">
			<div class="mybank-title">📚 学习设置 · 掷骰前答题</div>
			<button type="button" class="btn-small mybank-preview-btn" @click="handlePreview">
				{{ preview ? "换一题" : "预览题目" }}
			</button>
		</div>
		<div class="mybank-desc">答对才能掷骰子，答错或超时本回合跳过（限时 45 秒 · 当前：{{ scopeLabel }}）</div>

		<div v-if="showGuide" class="mybank-guide">
			<div class="mybank-guide-text">👋 第一次玩？先选好孩子的年级和科目吧～</div>
			<button type="button" class="btn-small mybank-guide-btn" @click="handleGuideDone">选好啦</button>
		</div>

		<div class="mybank-fields">
			<label class="mybank-field">
				<span>科目</span>
				<select :value="quizStore.subject" @change="handleSubjectChange">
					<option v-for="item in EDU_SUBJECTS" :key="item.value" :value="item.value">
						{{ item.icon }} {{ item.label }}
					</option>
				</select>
			</label>
			<label class="mybank-field">
				<span>年级</span>
				<select :value="quizStore.grade" @change="handleGradeChange">
					<option v-for="item in EDU_GRADES" :key="item.value" :value="item.value">
						{{ item.label }}
					</option>
				</select>
			</label>
			<label class="mybank-field">
				<span>册数</span>
				<select :value="quizStore.volume" @change="handleVolumeChange">
					<option v-for="item in EDU_VOLUMES" :key="item.value" :value="item.value">
						{{ item.label }}
					</option>
				</select>
			</label>
		</div>

		<div v-if="preview" class="mybank-preview">
			<div class="mybank-preview-tag">
				{{ preview.subjectLabel }} · {{ gradeLabel(preview.grade) }} · {{ volumeLabel(preview.volume) }}
			</div>
			<div v-if="preview.passage" class="mybank-preview-passage">{{ preview.passage }}</div>
			<div class="mybank-preview-text">{{ preview.text }}</div>
			<ol class="mybank-preview-options">
				<li v-for="(option, index) in preview.options" :key="index">
					<span class="mybank-option-key">{{ "ABCDEFGH"[index] || index + 1 }}.</span>
					{{ option }}
				</li>
			</ol>
			<div class="mybank-preview-answer">答案：{{ preview.answer }}</div>
		</div>
	</div>
</template>

<style lang="scss" scoped>
.mybank-settings {
	width: 100%;
	flex: 0 0 auto;
	box-sizing: border-box;
	border-radius: 0.9rem;
	border: 0.125rem dashed rgba(180, 83, 9, 0.35);
	background: rgba(255, 251, 235, 0.75);
	padding: 0.65rem 0.8rem 0.75rem;
	color: #6b4e1f;
}

.mybank-settings.is-first-visit {
	border-color: var(--fp-color-primary);
	box-shadow: 0 0 0 0.14rem rgba(255, 143, 0, 0.25);
}

.mybank-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.4rem;
	margin-bottom: 0.2rem;

	.mybank-preview-btn {
		flex: 0 0 auto;
		font-size: 0.78rem;
		padding: 0.3rem 0.55rem;
		border-radius: 0.45rem;
	}
}

.mybank-title {
	font-size: 1.02rem;
	font-weight: 700;
	color: #92400e;
	margin-bottom: 0.25rem;
}

.mybank-guide {
	display: flex;
	align-items: center;
	gap: 0.45rem;
	margin-bottom: 0.35rem;
	padding: 0.35rem 0.5rem;
	border-radius: 0.55rem;
	background: rgba(255, 143, 0, 0.14);
	border: 0.1rem solid rgba(255, 143, 0, 0.45);

	.mybank-guide-text {
		flex: 1;
		font-size: 0.82rem;
		line-height: 1.4;
		font-weight: 600;
		color: #92400e;
	}

	.mybank-guide-btn {
		flex: 0 0 auto;
		font-size: 0.84rem;
		padding: 0.35rem 0.65rem;
		border-radius: 0.5rem;
	}
}

.mybank-desc {
	font-size: 0.82rem;
	line-height: 1.45;
	color: #8a6a3a;
	margin-bottom: 0.5rem;
}

.mybank-fields {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.4rem 0.5rem;
}

.mybank-field {
	display: flex;
	align-items: center;
	gap: 0.35rem;
	font-size: 0.88rem;
	font-weight: 600;
	color: #6b4e1f;
	min-width: 0;

	&:nth-child(3) {
		grid-column: span 2;
	}

	select {
		flex: 1;
		min-width: 0;
		height: 2.15rem;
		padding: 0 0.45rem;
		border-radius: 0.5rem;
		border: 0.08rem solid rgba(180, 83, 9, 0.4);
		background: #fff;
		color: #4b3621;
		font-size: 0.92rem;
		font-weight: 600;
		outline: none;
		cursor: pointer;
	}
}

.mybank-summary {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.4rem;
	margin-top: 0.55rem;
}

.mybank-scope {
	font-size: 0.8rem;
	color: #7c5a26;
}

.mybank-preview-btn {
	flex: 0 0 auto;
}

.mybank-preview {
	margin-top: 0.55rem;
	border-radius: 0.6rem;
	background: #fff;
	border: 0.0625rem solid rgba(180, 83, 9, 0.2);
	padding: 0.5rem 0.6rem;
	max-height: 13rem;
	overflow-y: auto;
}

.mybank-preview-tag {
	font-size: 0.72rem;
	color: #9a7b4f;
	margin-bottom: 0.2rem;
}

.mybank-preview-passage {
	white-space: pre-wrap;
	font-size: 0.76rem;
	line-height: 1.45;
	max-height: 5rem;
	overflow-y: auto;
	color: #6b7280;
	background: #f8fafc;
	border-left: 0.15rem solid #cbd5e1;
	padding: 0.3rem 0.4rem;
	border-radius: 0.3rem;
	margin-bottom: 0.3rem;
}

.mybank-preview-text {
	font-size: 0.86rem;
	font-weight: 600;
	line-height: 1.45;
	white-space: pre-wrap;
	color: #374151;
	margin-bottom: 0.3rem;
}

.mybank-preview-options {
	margin: 0;
	padding-left: 0.1rem;
	list-style: none;
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
	gap: 0.15rem 0.5rem;
	font-size: 0.8rem;
	color: #4b5563;

	.mybank-option-key {
		font-weight: 700;
		color: #92400e;
		margin-right: 0.15rem;
	}
}

.mybank-preview-answer {
	margin-top: 0.3rem;
	font-size: 0.78rem;
	font-weight: 600;
	color: #15803d;
}
</style>
