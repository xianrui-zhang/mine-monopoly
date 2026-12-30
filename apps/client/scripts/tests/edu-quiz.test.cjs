const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "../..");
const read = relative => fs.readFileSync(path.join(root, relative), "utf8");
const flush = async () => { for (let index = 0; index < 20; index++) await Promise.resolve(); };

function evaluate(source, globals) {
	const result = ts.transpileModule(source, {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
	});
	return vm.runInNewContext(result.outputText, { exports: {}, ...globals });
}

function functions(relative, names) {
	const source = read(relative).replace(/^[\s\S]*?<script setup lang="ts">/, "").split("</script>")[0];
	const ast = ts.createSourceFile(relative, source, ts.ScriptTarget.Latest, true);
	return ast.statements.filter(node => ts.isFunctionDeclaration(node) && names.includes(node.name.text))
		.map(node => node.getText(ast)).join("\n");
}

function methods(relative, className, names) {
	const ast = ts.createSourceFile(relative, read(relative), ts.ScriptTarget.Latest, true);
	const definition = ast.statements.find(node => ts.isClassDeclaration(node) && node.name.text === className);
	return definition.members.filter(node => names.includes(node.name?.getText(ast)))
		.map(node => node.getText(ast)).join("\n");
}
function roleRoom(users) {
	const messages = [];
	let workers = 0;
	const Harness = evaluate("class Harness {" + methods("src/core/monopoly-host/Room.ts", "Room", ["startGame", "loadSave"]) + "}\nHarness;", {
		useMapData: () => ({ roles: [{ id: "valid-role" }, { id: "other-role" }] }),
		SocketMsgType: { MsgNotify: "notice", GameStart: "start" },
		SocketMsgSource: { Server: "server" },
		WorkerState: { Initializing: "initializing" },
		clearAIRemoteUsageStats() {},
		crypto: { randomUUID: () => "session" },
		GameProcessWorker: class { constructor() { workers++; } addEventListener() {} },
		window: { addEventListener() {} },
	});
	const room = new Harness();
	Object.assign(room, {
		mapInfo: {}, localParty: true, ownerId: "owner", isStarted: false, gameProcessWorker: null,
		ensureAiPlayersReadyForStart: () => ({ success: true }),
		getAllRoomUsers: () => users,
		getGameParticipants: () => users,
		getParticipatingHumanUserIds: () => users.map(user => user.userId),
		saveManager: { validatePlayers: () => ({ valid: true, aiPlayerIds: [] }) },
		ensureAiPlayersForSave() {},
		roomBroadcast: message => messages.push(message),
		roomInfoBroadcast() {}, transitionTo() {}, startInitTimeout() {}, setupWorkerMessageHandler() {},
	});
	return { room, messages, workerCount: () => workers };
}

test("starting a room rejects missing and stale roles before creating a worker, then accepts corrected roles", async () => {
	for (const roleId of ["", "removed-role"]) {
		const users = [{ userId: "owner", username: "Owner", roleId: "valid-role" }, { userId: "child", username: "Child", roleId, isReady: true }];
		const { room, messages, workerCount } = roleRoom(users);
		await room.startGame();
		assert.equal(workerCount(), 0, `invalid role ${JSON.stringify(roleId)} must not start a worker`);
		assert.equal(room.isStarted, false);
		assert.equal(messages.at(-1)?.type, "notice");
		users[1].roleId = "other-role";
		await room.startGame();
		assert.equal(workerCount(), 1);
		assert.equal(room.isStarted, true);
	}
});

test("loading a save validates snapshot roles before lobby roles and reports rejected starts", async () => {
	for (const usePrevious of [false, true]) {
		const users = [{ userId: "owner", username: "Owner", roleId: "valid-role" }, { userId: "child", username: "Child", roleId: "", isReady: true }];
		const snapshot = { playerSnapshots: { child: { roleId: "other-role" } } };
		const valid = roleRoom(users);
		const result = await valid.room.loadSave({ snapshot, previousSnapshot: snapshot }, usePrevious);
		assert.equal(result.success, true);
		assert.equal(valid.workerCount(), 1);
		users[1].roleId = "other-role";
		const invalid = roleRoom(users);
		const invalidSnapshot = { playerSnapshots: { child: { roleId: "removed-role" } } };
		const rejected = await invalid.room.loadSave({ snapshot: invalidSnapshot, previousSnapshot: invalidSnapshot }, usePrevious);
		assert.equal(rejected.success, false);
		assert.equal(invalid.workerCount(), 0);
		assert.equal(invalid.room.pendingSaveData, null);
	}
});

test("the local room disables Start until every human has a role from the current map", () => {
	const relative = "src/views/room/components/local-party-room/local-party-room.vue";
	const source = read(relative).match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
	const ast = ts.createSourceFile(relative, source, ts.ScriptTarget.Latest, true);
	const declaration = ast.statements.filter(ts.isVariableStatement)
		.flatMap(node => node.declarationList.declarations).find(node => node.name.getText(ast) === "canStart");
	const players = [{ username: "Owner", roleId: "valid" }, { username: "Child", roleId: "" }];
	const disabled = evaluate(declaration.initializer.getText(ast) + ";", {
		computed: getter => ({ get value() { return getter(); } }),
		localPlayers: { value: players }, playerList: { value: players }, currentMap: { value: {} },
		roleList: { value: [{ id: "valid" }, { id: "other" }] }, MAX_PLAYERS: 6, useLoading: () => ({ loading: false }),
	});
	assert.equal(disabled.value, true);
	players[1].roleId = "removed";
	assert.equal(disabled.value, true);
	players[1].roleId = "other";
	assert.equal(disabled.value, false);
});

for (const relative of ["src/views/guest/guest.vue", "src/views/room/components/local-party-room/local-party-room.vue"]) {
	test(`${relative}: wrong-book review is reachable without an account or finishing a game`, () => {
		const source = read(relative);
		assert.ok(source.includes('<WrongBookDialog v-model:visible="wrongBookVisible"'));
		assert.ok(source.includes('@click="wrongBookVisible = true"'));
	});
}

test("knowledge-point quiz generation filters the engine's unrelated fallback", () => {
	const calls = [];
	let matching = false;
	const generate = evaluate(functions("src/utils/edu/mybank.ts", ["generateQuizQuestion"]) + "\ngenerateQuizQuestion;", {
		normalizeMyBankConfig: config => config,
		questionEngine: { config: {}, gen: (...args) => { calls.push(args); return { kp: matching ? "clock" : "addition" }; } },
		toQuizQuestion: question => question,
	});
	const config = { subject: "math", grade: 1, volume: "up" };
	assert.throws(() => generate(config, "clock"));
	assert.ok(calls.every(args => args[2] === "clock"));
	matching = true;
	assert.equal(generate(config, "clock").kp, "clock");
	assert.equal(generate(config).kp, "clock");
});

const wrongBookComponent = "src/components/common/wrong-book-dialog.vue";
const wrongRecord = { id: "original", text: "Original question", passage: "", kp: "clock", subject: "math", grade: 1, volume: "up" };

function practicePicker(generateQuizQuestion, quizStore = { subject: "math", grade: 1 }) {
	return evaluate(functions(wrongBookComponent, ["pickSimilarQuestion"]) + "\npickSimilarQuestion;", {
		generateQuizQuestion,
		quizStore,
		EDU_SUBJECTS: [{ value: "math", label: "数学" }, { value: "chinese", label: "语文" }],
	});
}

test("wrong-book practice never uses an unrelated question to prove mastery", () => {
	const pick = practicePicker(() => ({ id: "unrelated", text: "Unrelated question", kp: "addition" }));
	assert.equal(pick(wrongRecord), null);
});

test("wrong-book practice rejects the original question even when shuffled options change its ID", () => {
	const pick = practicePicker(() => ({ ...wrongRecord, id: "reshuffled" }));
	assert.equal(pick(wrongRecord), null);
});

test("wrong-book practice requires a known knowledge point and returns a distinct matching question", () => {
	let calls = 0;
	const pick = practicePicker((_config, knowledgePoint) => {
		calls++;
		assert.equal(knowledgePoint, "clock");
		return { ...wrongRecord, id: "new", text: "Different question" };
	});
	assert.equal(pick({ ...wrongRecord, kp: "" }), null);
	assert.equal(calls, 0);
	assert.equal(pick(wrongRecord).id, "new");
	assert.equal(practicePicker(() => { throw new Error("unavailable"); })(wrongRecord), null);
});

test("legacy wrong-book records recover their subject from its label rather than current preferences", () => {
	const pick = practicePicker(config => {
		assert.equal(config.subject, "math");
		return { ...wrongRecord, id: "variant", text: "Different question" };
	}, { subject: "chinese", grade: 3 });
	assert.equal(pick({ ...wrongRecord, subject: "", subjectLabel: "数学" })?.id, "variant");
});

test("wrong-book mastery has no manual shortcut and only follows a correct practice answer", () => {
	assert.doesNotMatch(read(wrongBookComponent), /@click="handleMastered\(record\)"/);
	const mastered = [];
	const wrong = [];
	const records = [];
	const practice = { value: null };
	const select = evaluate(functions(wrongBookComponent, ["selectPracticeOption"]) + "\nselectPracticeOption;", {
		practice,
		isQuizAnswerCorrect: (question, answer) => question.answer === answer,
		recordQuizAnswer: (...args) => records.push(args),
		addWrongQuestion: (...args) => wrong.push(args),
		markWrongMastered: id => mastered.push(id),
		refresh() {},
	});
	const question = { ...wrongRecord, id: "new", text: "Different question", options: ["yes", "no"], answer: "yes" };
	practice.value = { record: wrongRecord, question, resolved: false };
	select(1);
	assert.equal(mastered.length, 0);
	assert.equal(wrong.length, 1);
	practice.value = { record: wrongRecord, question, resolved: false };
	select(0);
	select(0);
	assert.deepEqual(mastered, ["original"]);
	assert.equal(records.length, 2);
});

function quizRewards(results = []) {
	const gains = [];
	const Harness = evaluate("class Harness {" + methods("src/core/worker/GameProcessWorker.ts", "GameProcess", ["rewardQuizCorrect", "requireQuizPassed"]) + "}\nHarness;", {
		GameProcess: { QUIZ_REWARD_MONEY: 100, QUIZ_RETRY_REWARD_MONEY: 50, QUIZ_STREAK_TARGET: 3, QUIZ_STREAK_BONUS: 500, QUIZ_TIMEOUT_MS: 45000 },
		GameLinkItem: { Player: "player" }, MoneyTag: { CARD: "card" },
		SocketMsgType: { QuizRequest: "quiz" }, SocketMsgSource: { Server: "server" }, OperateType: { QuizResult: "result" },
		operationListener: { onceAsyncWithTimeout: async () => results.shift() || { correct: false } },
		sendToUsers() {}, randomString: () => "timeout",
	});
	const player = { id: "child", name: "Child", quizStreak: 0, quizBestStreak: 0, quizCorrectTotal: 0, gain: async amount => gains.push(amount) };
	const game = new Harness();
	Object.assign(game, {
		players: new Map([[player.id, player]]), defaultTimeoutMs: 30000,
		createGameLinkItem: () => "child", gameDataBroadcast() {}, msgNotifyBroadcast() {}, gameLogBroadcast() {},
		setCurrentEventName() {}, waitForQuizVisible: async () => {}, waitIfPaused: async () => {},
	});
	return { game, player, gains };
}

test("best quiz streak continues past each three-answer reward without capping at three", async () => {
	const { game, player, gains } = quizRewards();
	for (let count = 0; count < 5; count++) await game.rewardQuizCorrect(player);
	assert.equal(player.quizBestStreak, 5);
	assert.equal(player.quizStreak, 5);
	assert.equal(player.quizCorrectTotal, 5);
	assert.deepEqual(gains, [100, 100, 100, 500, 100, 100]);
	await game.rewardQuizCorrect(player, true);
	assert.equal(player.quizBestStreak, 6);
	assert.deepEqual(gains.slice(-2), [50, 500]);
});

test("wrong and timed-out quizzes break only the consecutive streak, not cumulative reward progress", async () => {
	const results = [{ correct: false, retry: true }, { correct: true }];
	const { game, player, gains } = quizRewards(results);
	await game.rewardQuizCorrect(player);
	await game.rewardQuizCorrect(player);
	assert.equal(await game.requireQuizPassed(player.id), true);
	assert.equal(player.quizStreak, 1);
	assert.equal(player.quizBestStreak, 2);
	assert.equal(player.quizCorrectTotal, 3);
	assert.deepEqual(gains, [100, 100, 50, 500]);
	game.quizGate = null;
	assert.equal(await game.requireQuizPassed(player.id), false);
	assert.equal(player.quizStreak, 0);
	assert.equal(player.quizBestStreak, 2);
	assert.equal(player.quizCorrectTotal, 3);
});

test("local handoff and startup guide share one automatic pause without resuming a manual pause", () => {
	const localParty = { handoffVisible: true, transitionPaused: false };
	const quiz = { guideVisible: true };
	const util = { gamePaused: false };
	const calls = [];
	const Harness = evaluate("class Harness {" + methods("src/core/local-party/LocalPartySession.ts", "LocalPartySession", ["syncInteractionPause"]) + "}\nHarness;", {
		useLocalParty: () => localParty,
		useEduQuiz: () => quiz,
		useUtil: () => util,
		OperateType: { PauseGame: "pause", ResumeGame: "resume" },
	});
	const session = new Harness();
	session.room = { isStarted: true, getOwnerId: () => "owner", emitOperation: (_player, type) => calls.push(type) };
	session.syncInteractionPause();
	session.syncInteractionPause();
	assert.deepEqual(calls, ["pause"]);
	localParty.handoffVisible = false;
	session.syncInteractionPause();
	assert.deepEqual(calls, ["pause"]);
	quiz.guideVisible = false;
	session.syncInteractionPause();
	session.syncInteractionPause();
	assert.deepEqual(calls, ["pause", "resume"]);
	localParty.transitionPaused = false;
	util.gamePaused = true;
	localParty.handoffVisible = true;
	session.syncInteractionPause();
	localParty.handoffVisible = false;
	session.syncInteractionPause();
	assert.deepEqual(calls, ["pause", "resume"]);
});

test("expired queued dialogs are not delivered after the device is handed over", () => {
	const localParty = { activePlayerId: "", handoffPlayerId: "child", handoffVisible: true, dialogTimeoutOwners: { expired: "child" } };
	const delivered = [];
	const Harness = evaluate("class Harness {" + methods("src/core/local-party/LocalPartySession.ts", "LocalPartySession", ["receiveRoomPayload", "flushPendingInteractions"]) + "}\nHarness;", {
		useLocalParty: () => localParty,
		SocketMsgType: { RoundTimeOut: "timeout", ConfirmDialog: "confirm", ResumeGame: "resume" },
		PLAYER_ACTION_TYPES: new Set(),
		INTERACTION_DIALOG_TYPES: new Set(),
		BROADCAST_TYPES: new Set(["timeout"]),
	});
	const session = new Harness();
	Object.assign(session, {
		pendingInteractions: [{ recipientId: "child", message: { type: "selector", data: { timeoutId: "expired" } } }],
		parseRoomMessage: message => message,
		syncTurn() {}, syncInteractionPause() {}, trackDialogOwner() {},
		isDuplicateBroadcast: () => false,
		onMessage: message => delivered.push(message.type),
	});
	session.receiveRoomPayload("child", { type: "timeout", data: { timeoutId: "expired", playerId: "child" } });
	session.flushPendingInteractions("child");
	assert.deepEqual(delivered, ["timeout"]);
});

function clock() {
	let now = 0;
	let sequence = 0;
	const pending = new Map();
	return {
		globals: {
			Date: class extends Date { static now() { return now; } },
			setTimeout: (callback, delay) => {
				const id = ++sequence;
				pending.set(id, { callback, at: now + delay });
				return id;
			},
			clearTimeout: id => pending.delete(id),
			clearInterval() {},
		},
		advance(duration) {
			now += duration;
			for (const [id, timer] of [...pending]) {
				if (timer.at > now) continue;
				pending.delete(id);
				timer.callback();
			}
		},
	};
}

test("acknowledged fortune cards are not auto-dismissed by an independent client timer", async () => {
	const timer = clock();
	const current = { value: null };
	let acknowledgements = 0;
	const next = evaluate(functions("src/views/game/components/fortune-card-overlay.vue", ["next"]) + "\nnext;", {
		queue: { value: [{ name: "card", timeoutId: "fortune", waitForAck: true }] },
		current,
		entering: { value: false },
		closeTimer: undefined,
		window: timer.globals,
		FORTUNE_CARD_ACK_FALLBACK_MS: 20000,
		ackCurrent: () => { acknowledgements++; },
		Math,
	});
	next();
	timer.advance(60000);
	await flush();
	assert.equal(acknowledgements, 0);
	assert.equal(current.value?.timeoutId, "fortune");
	assert.match(read("src/views/game/components/fortune-card-overlay.vue"), /!localPartyStore.handoffVisible/);
});

for (const [relative, total] of [
	["src/views/game/components/edu-quiz-modal.vue", 45],
	["src/components/utils/fp-message-box/fp-message-box.vue", 30],
]) {
	test(`${relative}: countdown follows the matching server timer instead of wall time`, () => {
		const source = read(relative).match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
		const ast = ts.createSourceFile(relative, source, ts.ScriptTarget.Latest, true);
		const declaration = ast.statements.filter(ts.isVariableStatement)
			.flatMap(node => node.declarationList.declarations)
			.find(node => node.name.getText(ast) === "remainingSeconds");
		const utilStore = { waitingFor: { timeoutId: "current", remainingTime: 17 } };
		const remaining = evaluate(declaration.initializer.getText(ast) + ";", {
			computed: getter => ({ get value() { return getter(); } }),
			active: { value: { timeoutId: "current", timeoutSeconds: total, startedAt: 0, ackedVisible: true } },
			props: { timeoutId: "current", timeoutSeconds: total },
			utilStore,
			now: { value: 999000 }, mountedAt: 0,
			Math,
		});
		assert.equal(remaining.value, 17);
		utilStore.waitingFor.timeoutId = "other-dialog";
		assert.equal(remaining.value, total);
	});
}

test("an operation created while paused receives its full timeout only after resume", async () => {
	const timer = clock();
	const OperateListener = evaluate(read("src/core/worker/class/OperateListener.ts") + "\nexports.OperateListener;", timer.globals);
	const listener = new OperateListener();
	listener.pause();
	timer.advance(10000);
	let done = false;
	const result = listener.onceAsyncWithTimeout("child", "confirm", { timeout: 5000, defaultValue: "expired" })
		.then(value => { done = true; return value; });
	timer.advance(60000);
	await flush();
	assert.equal(done, false);
	listener.resume();
	timer.advance(4999);
	await flush();
	assert.equal(done, false);
	timer.advance(1);
	assert.equal(await result, "expired");
});

test("answer records preserve timeout mode and default ordinary answers to solo", () => {
	const records = [];
	const questionEngine = { config: {} };
	const record = evaluate(functions("src/utils/edu/mybank.ts", ["recordQuizAnswer"]) + "\nrecordQuizAnswer;", {
		questionEngine,
		statStore: { record: (...args) => records.push(args) },
		console,
	});
	const question = { subject: "math", grade: 1, volume: "up", raw: { text: "1 + 1 = ?" } };
	record(question, true, 3.14);
	record(question, false, 45, "timeout");
	assert.deepEqual(records.map(args => args[3]), ["solo", "timeout"]);
	assert.equal(records[0][2], 3.1);
	assert.equal(questionEngine.config.grade, 1);
});

test("the quiz waits until the startup guide is closed before acknowledging visibility", () => {
	const calls = [];
	const quizStore = {
		guideVisible: true,
		active: { timeoutId: "quiz", resolved: false, ackedVisible: false },
		markVisible: () => { calls.push("visible"); return true; },
	};
	const utilStore = { gamePaused: false };
	const acknowledge = evaluate(functions("src/views/game/components/edu-quiz-modal.vue", ["ackVisibleIfNeeded"]) + "\nackVisibleIfNeeded;", {
		quizStore,
		utilStore,
		localPartyStore: { isActive: true, handoffVisible: false },
		useMonopolyClient: () => ({ ackQuizVisible: () => calls.push("ack") }),
		console,
	});
	acknowledge();
	assert.deepEqual(calls, []);
	quizStore.guideVisible = false;
	utilStore.gamePaused = true;
	acknowledge();
	assert.deepEqual(calls, []);
	utilStore.gamePaused = false;
	acknowledge();
	assert.deepEqual(calls, ["visible", "ack"]);
	assert.match(read("src/views/game/components/edu-quiz-modal.vue"), /v-if="active && !utilStore.gamePaused"/);
});

test("late or unrelated timeout events do not record an answered quiz as unanswered", () => {
	const records = [];
	const quizStore = { active: { timeoutId: "quiz", resolved: true, question: {}, startedAt: Date.now() } };
	const handleTimeOut = evaluate(functions("src/views/game/components/edu-quiz-modal.vue", ["handleTimeOut"]) + "\nhandleTimeOut;", {
		quizStore,
		clearCloseTimer() {},
		recordQuizAnswer: (...args) => records.push(args),
		FPMessage() {},
		Date,
	});
	quizStore.close = () => { quizStore.active = null; };
	handleTimeOut({ timeoutId: "quiz" });
	assert.equal(records.length, 0);
	quizStore.active = { timeoutId: "next", resolved: false, question: {}, startedAt: Date.now() };
	handleTimeOut({ timeoutId: "other-dialog" });
	handleTimeOut();
	assert.equal(records.length, 0);
	assert.ok(quizStore.active);
	handleTimeOut({ timeoutId: "next" });
	assert.equal(records.length, 1);
	assert.equal(records[0][3], "timeout");
	assert.equal(quizStore.active, null);
});
test("retry quiz carries first-question knowledge point and tip to Worker", async () => {
	const results = [{ correct: false, retry: true, retryKp: "整数乘法·三位数乘两位数", retryTip: "先用个位乘" }, { correct: true }];
	const requests = [];
	const Harness = evaluate("class Harness {" + methods("src/core/worker/GameProcessWorker.ts", "GameProcess", ["requireQuizPassed"]) + "}\nHarness;", {
		GameProcess: { QUIZ_TIMEOUT_MS: 45000 },
		GameLinkItem: { Player: "player" }, MoneyTag: { CARD: "card" },
		SocketMsgType: { QuizRequest: "quiz" }, SocketMsgSource: { Server: "server" }, OperateType: { QuizResult: "result" },
		operationListener: { onceAsyncWithTimeout: async () => results.shift() || { correct: false } },
		sendToUsers: (_users, msg) => requests.push(msg.data),
		randomString: () => "timeout",
	});
	const player = { id: "child", name: "Child", isAI: false, quizStreak: 0, quizBestStreak: 0, quizCorrectTotal: 0, gain: async () => {} };
	const game = new Harness();
	Object.assign(game, {
		players: new Map([[player.id, player]]), defaultTimeoutMs: 30000,
		createGameLinkItem: () => "child", gameDataBroadcast() {}, msgNotifyBroadcast() {}, gameLogBroadcast() {},
		setCurrentEventName() {}, waitForQuizVisible: async () => {}, waitIfPaused: async () => {}, rewardQuizCorrect: async () => {},
	});
	assert.equal(await game.requireQuizPassed(player.id), true);
	assert.equal(requests.length, 2);
	assert.equal(requests[0].attempt, 1);
	assert.equal(requests[0].reviewKp, "");
	assert.equal(requests[1].attempt, 2);
	assert.equal(requests[1].reviewKp, "整数乘法·三位数乘两位数");
	assert.equal(requests[1].reviewTip, "先用个位乘");
});

test("retry button is offered only on the first attempt", () => {
	const source = read("src/views/game/components/edu-quiz-modal.vue");
	const template = source.split("<template>")[1].split("</template>")[0];
	const retryButton = template.match(/<button[^>]*class="edu-wrong-retry"[^>]*>/);
	assert.ok(retryButton, "应存在翻盘按钮");
	assert.match(retryButton[0], /v-if="active\.attempt === 1"/, "翻盘按钮只能在第一题答错时出现");
	assert.match(template, /本回合翻盘机会已用完/, "第二次答错应提示机会已用完");
});

test("openRequest generates a knowledge-point-matched correction question with review tip", () => {
	const calls = [];
	// store 用 defineStore，直接抽取 pickQuestion / openRequest 函数体验证
	const storeSrc = read("src/store/edu-quiz.ts");
	const ast = ts.createSourceFile("store.ts", storeSrc, ts.ScriptTarget.Latest, true);
	let storeDef;
	const visit = node => {
		if (ts.isCallExpression(node) && node.expression.getText(ast) === "defineStore") storeDef = node;
		ts.forEachChild(node, visit);
	};
	visit(ast);
	const actions = storeDef.arguments[1].properties.find(p => p.name?.getText(ast) === "actions");
	const actionNames = ["pickQuestion", "openRequest"];
	const bodies = actions.initializer.properties.filter(p => actionNames.includes(p.name?.getText(ast)))
		.map(p => p.getText(ast)).join(",\n");
	const store = evaluate("const store = {" + bodies + "}; store;", {
		generateQuizQuestion: (config, kp) => { calls.push(kp); return { id: kp ? "review-" + kp : "normal", kp: kp || "其他", tip: "方法提示" }; },
		EDU_QUIZ_TIMEOUT_SECONDS: 45,
		MAX_RECENT_QUESTION_IDS: 24,
	});
	Object.assign(store, { config: { subject: "math", grade: 4, volume: "up" }, recentQuestionIds: [], active: null });
	store.openRequest({ playerId: "child", timeoutId: "q1", attempt: 1 });
	assert.equal(calls[0], undefined);
	store.openRequest({ playerId: "child", timeoutId: "q2", attempt: 2, reviewKp: "整数乘法·三位数乘两位数", reviewTip: "先用个位乘" });
	assert.equal(calls[1], "整数乘法·三位数乘两位数");
	assert.equal(store.active.question.kp, "整数乘法·三位数乘两位数");
	assert.equal(store.active.reviewTip, "先用个位乘");
	assert.equal(store.active.attempt, 2);
});
