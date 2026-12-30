import { defineStore } from "pinia";
import {
	EDU_QUIZ_TIMEOUT_SECONDS,
	generateQuizQuestion,
	isQuizAnswerCorrect,
	loadMyBankConfig,
	normalizeMyBankConfig,
	recordQuizAnswer,
	saveMyBankConfig,
	type EduQuizQuestion,
	type MyBankConfig,
} from "@src/utils/edu/mybank";
import type { EduSubject, EduVolume } from "edu-bank";
import { addWrongQuestion } from "@src/utils/edu/wrong-book";

export interface EduQuizActive {
	playerId: string;
	timeoutId: string;
	question: EduQuizQuestion | null;
	error: string | null;
	startedAt: number;
	/** 本题答题限时（秒），默认 45 秒 */
	timeoutSeconds: number;
	/** 第几次尝试：1 = 第一题，2 = 答错后「再答一题」同知识点订正题 */
	attempt: number;
	/** 翻盘订正题展示的提示（来自第一题解析） */
	reviewTip: string;
	/** 是否已向 Worker 确认题目可见（确认后才开始答题倒计时） */
	ackedVisible?: boolean;
	resolved: boolean;
	selectedIndex: number | null;
	correct: boolean | null;
}

const MAX_RECENT_QUESTION_IDS = 24;

/**
 * 掷骰前答题状态：题库范围配置（本地持久化）+ 当前答题请求
 */
export const useEduQuiz = defineStore("edu-quiz", {
	state: () => {
		const config = loadMyBankConfig();
		return {
			subject: config.subject as EduSubject,
			grade: config.grade,
			volume: config.volume as EduVolume,
			active: null as EduQuizActive | null,
			guideVisible: false,
			recentQuestionIds: [] as string[],
			stats: { asked: 0, correct: 0 },
		};
	},
	getters: {
		config(state): MyBankConfig {
			return { subject: state.subject, grade: state.grade, volume: state.volume };
		},
	},
	actions: {
		/** 开始新对局时重置本局学习统计（错题本保留，不受影响） */
		resetStats() {
			this.stats = { asked: 0, correct: 0 };
		},
		setSubject(subject: EduSubject) {
			this.subject = normalizeMyBankConfig({ ...this.config, subject }).subject;
			saveMyBankConfig(this.config);
		},
		setGrade(grade: number) {
			this.grade = normalizeMyBankConfig({ ...this.config, grade }).grade;
			saveMyBankConfig(this.config);
		},
		setVolume(volume: EduVolume) {
			this.volume = normalizeMyBankConfig({ ...this.config, volume }).volume;
			saveMyBankConfig(this.config);
		},
		/** 房间设置面板预览题目（不影响游戏中的去重记录） */
		previewQuestion(): EduQuizQuestion {
			return generateQuizQuestion(this.config);
		},
		pickQuestion(knowledgePoint?: string): EduQuizQuestion {
			let fallback: EduQuizQuestion | null = null;
			for (let i = 0; i < 8; i++) {
				let question: EduQuizQuestion;
				try {
					question = generateQuizQuestion(this.config, knowledgePoint);
				} catch (err) {
					// 指定知识点无题时退回普通抽题，避免订正流程卡死
					if (knowledgePoint) return this.pickQuestion();
					throw err;
				}
				fallback = fallback ?? question;
				if (!this.recentQuestionIds.includes(question.id)) {
					this.recentQuestionIds.push(question.id);
					if (this.recentQuestionIds.length > MAX_RECENT_QUESTION_IDS) this.recentQuestionIds.shift();
					return question;
				}
			}
			return fallback as EduQuizQuestion;
		},
		openRequest(request: {
			playerId: string;
			timeoutId: string;
			timeoutSeconds?: number;
			attempt?: number;
			reviewKp?: string;
			reviewTip?: string;
		}) {
			if (this.active && this.active.timeoutId === request.timeoutId) return;
			const attempt = request.attempt && request.attempt > 0 ? request.attempt : 1;
			const reviewKp = typeof request.reviewKp === "string" ? request.reviewKp : "";
			let question: EduQuizQuestion | null = null;
			let error: string | null = null;
			try {
				question = this.pickQuestion(attempt === 2 && reviewKp ? reviewKp : undefined);
			} catch (err) {
				error = err instanceof Error ? err.message : "题库加载失败";
			}
			this.active = {
				playerId: request.playerId,
				timeoutId: request.timeoutId,
				question,
				error,
				startedAt: Date.now(),
				timeoutSeconds: request.timeoutSeconds && request.timeoutSeconds > 0 ? request.timeoutSeconds : EDU_QUIZ_TIMEOUT_SECONDS,
				attempt,
				reviewTip: typeof request.reviewTip === "string" ? request.reviewTip : "",
				ackedVisible: false,
				resolved: false,
				selectedIndex: null,
				correct: null,
			};
		},
		/**
		 * 确认题目可见：重置计时起点（本地派对交接/引导期间不消耗答题时间）。
		 * 返回是否真正标记（幂等）；向 Worker 发送 QuizAck 由调用方完成。
		 */
		markVisible(timeoutId: string) {
			const active = this.active;
			if (!active || active.timeoutId !== timeoutId || active.ackedVisible) return false;
			active.ackedVisible = true;
			active.startedAt = Date.now();
			return true;
		},
		/** 玩家选择选项：立即判定并记录结果，返回是否答对 */
		answer(selectedIndex: number): { correct: boolean; question: EduQuizQuestion } | null {
			const active = this.active;
			if (!active || active.resolved || !active.question) return null;
			const question = active.question;
			const chosen = question.options[selectedIndex] ?? "";
			const correct = isQuizAnswerCorrect(question, chosen);
			active.resolved = true;
			active.selectedIndex = selectedIndex;
			active.correct = correct;
			this.stats.asked += 1;
			if (correct) this.stats.correct += 1;
			recordQuizAnswer(question, correct, (Date.now() - active.startedAt) / 1000);
			if (!correct) addWrongQuestion(question, selectedIndex);
			return { correct, question };
		},
		/** 题库异常时的兜底：直接视为答题失败 */
		failActive() {
			const active = this.active;
			if (!active || active.resolved) return null;
			active.resolved = true;
			active.correct = false;
			this.active = null;
			return active;
		},
		close() {
			this.active = null;
		},
	},
});
