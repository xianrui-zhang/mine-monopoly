import type { EduQuizQuestion } from "./mybank";

/** 错题本记录（答题答错时自动收集，结算页可回顾） */
export interface WrongQuestionRecord {
	id: string;
	text: string;
	passage: string;
	options: string[];
	answer: string;
	/** 玩家当时选择错误答案 */
	selected: string;
	tip: string;
	kp: string;
	subjectLabel: string;
	grade: number;
	volume: string;
	/** 累计答错次数 */
	wrongCount: number;
	/** 最近一次答错时间 */
	lastWrongAt: number;
}

export const WRONG_BOOK_KEY = "mm_wrong_book_v1";
const MAX_WRONG_QUESTIONS = 30;

function normalizeRecord(raw: any): WrongQuestionRecord | null {
	if (!raw || typeof raw !== "object") return null;
	const text = String(raw.text ?? "").trim();
	if (!text) return null;
	const options = Array.isArray(raw.options) ? raw.options.map((item: unknown) => String(item ?? "")) : [];
	return {
		id: String(raw.id ?? text),
		text,
		passage: String(raw.passage ?? ""),
		options,
		answer: String(raw.answer ?? ""),
		selected: String(raw.selected ?? ""),
		tip: String(raw.tip ?? ""),
		kp: String(raw.kp ?? ""),
		subjectLabel: String(raw.subjectLabel ?? ""),
		grade: Number(raw.grade) || 0,
		volume: String(raw.volume ?? ""),
		wrongCount: Math.max(1, Number(raw.wrongCount) || 1),
		lastWrongAt: Number(raw.lastWrongAt) || Date.now(),
	};
}

export function loadWrongBook(): WrongQuestionRecord[] {
	try {
		const raw = localStorage.getItem(WRONG_BOOK_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed
			.map(normalizeRecord)
			.filter((item): item is WrongQuestionRecord => item !== null)
			.sort((a, b) => b.lastWrongAt - a.lastWrongAt);
	} catch {
		return [];
	}
}

function saveWrongBook(list: WrongQuestionRecord[]): void {
	try {
		localStorage.setItem(WRONG_BOOK_KEY, JSON.stringify(list.slice(0, MAX_WRONG_QUESTIONS)));
	} catch {
		/* 忽略存储异常 */
	}
}

/** 答错后把题目加入错题本（同一道题会累计错误次数并移到最前） */
export function addWrongQuestion(question: EduQuizQuestion, selectedIndex: number | null): void {
	const selected = selectedIndex !== null && selectedIndex >= 0 ? question.options[selectedIndex] ?? "" : "";
	const list = loadWrongBook();
	const existing = list.find((item) => item.id === question.id);
	const record: WrongQuestionRecord = {
		id: question.id,
		text: question.text,
		passage: question.passage,
		options: [...question.options],
		answer: question.answer,
		selected,
		tip: question.tip,
		kp: question.kp,
		subjectLabel: question.subjectLabel,
		grade: question.grade,
		volume: question.volume,
		wrongCount: (existing?.wrongCount ?? 0) + 1,
		lastWrongAt: Date.now(),
	};
	const rest = list.filter((item) => item.id !== question.id);
	saveWrongBook([record, ...rest]);
}

export function removeWrongQuestion(id: string): void {
	saveWrongBook(loadWrongBook().filter((item) => item.id !== id));
}

export function clearWrongBook(): void {
	try {
		localStorage.removeItem(WRONG_BOOK_KEY);
	} catch {
		/* 忽略存储异常 */
	}
}
