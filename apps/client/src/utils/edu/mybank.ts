/**
 * 我的题库（edu-bank）适配层
 * 按「科目 / 年级 / 册别」从 edu-bank 抽题并统一转为选择题，同时把答题结果写回学习统计与错题本。
 * edu-bank 只负责出题、判题、统计，不含任何 UI 与游戏逻辑。
 */
import { questionEngine, statStore } from "edu-bank";
import type { EduSubject, EduVolume, Question } from "edu-bank";

export interface MyBankConfig {
	subject: EduSubject;
	grade: number;
	volume: EduVolume;
}

export interface EduQuizQuestion {
	/** 用于同一局内去重的题目签名 */
	id: string;
	text: string;
	sub: string;
	passage: string;
	options: string[];
	/** 正确答案文本（与 options 中的某一项一致） */
	answer: string;
	tip: string;
	kp: string;
	subject: EduSubject;
	subjectLabel: string;
	grade: number;
	volume: EduVolume;
	/** 原始题目对象，用于回写统计 */
	raw: Question;
}

export const MYBANK_PREF_KEY = "mm_mybank_pref_v1";

export const EDU_SUBJECTS: { value: EduSubject; label: string; icon: string }[] = [
	{ value: "chinese", label: "语文", icon: "📕" },
	{ value: "math", label: "数学", icon: "📐" },
	{ value: "english", label: "英语", icon: "📘" },
	{ value: "pinyin", label: "拼音", icon: "🔤" },
];

export const EDU_GRADES: { value: number; label: string }[] = [
	{ value: 1, label: "一年级" },
	{ value: 2, label: "二年级" },
	{ value: 3, label: "三年级" },
	{ value: 4, label: "四年级" },
	{ value: 5, label: "五年级" },
	{ value: 6, label: "六年级" },
];

export const EDU_VOLUMES: { value: EduVolume; label: string }[] = [
	{ value: "", label: "不限册别" },
	{ value: "up", label: "上册" },
	{ value: "down", label: "下册" },
];

export const MYBANK_DEFAULT_CONFIG: MyBankConfig = { subject: "chinese", grade: 1, volume: "" };

/** 答题限时（秒）：与 Worker 默认答题超时保持一致，用于弹窗倒计时展示 */
export const EDU_QUIZ_TIMEOUT_SECONDS = 45;

/** 是否已经保存过题库偏好（用于首次进入时的选年级引导） */
export function hasSavedMyBankConfig(): boolean {
	try {
		return Boolean(localStorage.getItem(MYBANK_PREF_KEY));
	} catch {
		return false;
	}
}

const VALID_SUBJECTS: EduSubject[] = ["pinyin", "english", "math", "chinese"];
const VALID_VOLUMES: EduVolume[] = ["", "up", "down"];

function safeText(value: unknown): string {
	return String(value == null ? "" : value).trim();
}

function hashStr(input: string): string {
	let h = 5381;
	for (let i = 0; i < input.length; i++) h = ((h << 5) + h + input.charCodeAt(i)) | 0;
	return (h >>> 0).toString(36);
}

export function subjectLabel(subject: EduSubject): string {
	return EDU_SUBJECTS.find((item) => item.value === subject)?.label || "语文";
}

export function gradeLabel(grade: number): string {
	return EDU_GRADES.find((item) => item.value === Number(grade))?.label || `${grade}年级`;
}

export function volumeLabel(volume: EduVolume): string {
	return EDU_VOLUMES.find((item) => item.value === volume)?.label || "不限册别";
}

export function normalizeMyBankConfig(raw: unknown): MyBankConfig {
	const input = (raw && typeof raw === "object" ? raw : {}) as Partial<MyBankConfig>;
	const subject = VALID_SUBJECTS.includes(input.subject as EduSubject)
		? (input.subject as EduSubject)
		: MYBANK_DEFAULT_CONFIG.subject;
	const gradeNum = Number(input.grade);
	const grade = Number.isInteger(gradeNum) && gradeNum >= 1 && gradeNum <= 6 ? gradeNum : MYBANK_DEFAULT_CONFIG.grade;
	const volume = VALID_VOLUMES.includes(input.volume as EduVolume) ? (input.volume as EduVolume) : MYBANK_DEFAULT_CONFIG.volume;
	return { subject, grade, volume };
}

export function loadMyBankConfig(): MyBankConfig {
	try {
		const raw = localStorage.getItem(MYBANK_PREF_KEY);
		return normalizeMyBankConfig(raw ? JSON.parse(raw) : null);
	} catch {
		return { ...MYBANK_DEFAULT_CONFIG };
	}
}

export function saveMyBankConfig(config: MyBankConfig): void {
	try {
		localStorage.setItem(MYBANK_PREF_KEY, JSON.stringify(normalizeMyBankConfig(config)));
	} catch {
		/* 忽略存储异常 */
	}
}

export function configLabel(config: MyBankConfig): string {
	return `${subjectLabel(config.subject)} · ${gradeLabel(config.grade)} · ${volumeLabel(config.volume)}`;
}

// 后台预热题库与统计（IndexedDB 中的自定义导入题加载完成后自动生效）
try {
	void Promise.resolve(questionEngine.ready).catch(() => undefined);
	void Promise.resolve(statStore.whenReady()).catch(() => undefined);
} catch {
	/* 忽略初始化异常 */
}

function toQuizQuestion(raw: Question, subject: EduSubject, grade: number, volume: EduVolume): EduQuizQuestion | null {
	if (!raw || !safeText(raw.text)) return null;
	const rawOptions = Array.isArray(raw.options) ? raw.options.map(safeText) : [];
	const seen = new Set<string>();
	const options: string[] = [];
	for (const option of rawOptions) {
		if (!option || seen.has(option)) continue;
		seen.add(option);
		options.push(option);
	}
	const answer = safeText(raw.answer);
	if (options.length < 2 || !options.includes(answer)) return null;

	const text = safeText(raw.text);
	const passage = safeText(raw.passage);
	return {
		id: hashStr(`${subject}|${grade}|${volume}|${text}|${options.join("|")}|${passage}`),
		text,
		sub: safeText(raw.sub),
		passage,
		options,
		answer,
		tip: safeText(raw.tip),
		kp: safeText(raw.kp),
		subject,
		subjectLabel: subjectLabel(subject),
		grade,
		volume,
		raw,
	};
}

/** 从 edu-bank 抽一道选择题；指定册别无题时自动退回“不限册别” */
export function generateQuizQuestion(config: MyBankConfig, knowledgePoint?: string): EduQuizQuestion {
	const cfg = normalizeMyBankConfig(config);
	questionEngine.config.subject = cfg.subject;
	questionEngine.config.grade = cfg.grade;
	questionEngine.config.volume = cfg.volume;
	questionEngine.config.answerMode = "choice";

	const attempts: { volume: EduVolume; rounds: number }[] = cfg.volume
		? [
				{ volume: cfg.volume, rounds: 10 },
				{ volume: "", rounds: 10 },
			]
		: [{ volume: "", rounds: 16 }];

	for (const attempt of attempts) {
		for (let i = 0; i < attempt.rounds; i++) {
			let raw: Question | null = null;
			try {
				raw = questionEngine.gen(cfg.subject, cfg.grade, knowledgePoint, attempt.volume || undefined);
				if (raw?.input) raw = questionEngine.toChoice(raw);
			} catch {
				raw = null;
			}
			if (!raw || (knowledgePoint && raw.kp !== knowledgePoint)) continue;
			const question = toQuizQuestion(raw, cfg.subject, cfg.grade, attempt.volume);
			if (question) return question;
		}
	}
	throw new Error("题库抽题失败，请换一个年级/科目/册别后重试");
}

function normalizeAnswer(value: string): string {
	return String(value == null ? "" : value).trim().toLowerCase();
}

export function isQuizAnswerCorrect(question: EduQuizQuestion, optionText: string): boolean {
	return normalizeAnswer(optionText) === normalizeAnswer(question.answer);
}

/** 回写 edu-bank 学习统计与错题本（不阻塞游戏流程） */
export function recordQuizAnswer(question: EduQuizQuestion, correct: boolean, seconds: number, mode: "solo" | "timeout" = "solo"): void {
	try {
		questionEngine.config.subject = question.subject;
		questionEngine.config.grade = question.grade;
		questionEngine.config.volume = question.volume;
		statStore.record(question.raw, !!correct, Math.max(0, Math.round(seconds * 10) / 10), mode);
	} catch (error) {
		console.warn("我的题库统计记录失败", error);
	}
}
