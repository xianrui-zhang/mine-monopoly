const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const ts = require("typescript");

const file = path.resolve(__dirname, "../../src/views/game/components/edu-quiz-modal.vue");
const component = fs.readFileSync(file, "utf8");
const source = component.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);

function evaluate(source, globals) {
	const result = ts.transpileModule(source, {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
	});
	return vm.runInNewContext(result.outputText, globals);
}

function harness(name) {
	const definition = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name.text === name);
	assert.ok(definition, `Missing handler: ${name}`);
	const calls = [];
	const quizStore = {
		active: { resolved: false },
		answer: () => ({ correct: true }),
		close: () => calls.push("close"),
	};
	const handler = evaluate(`${definition.getText(ast)}\n${name};`, {
		quizStore,
		clearCloseTimer: () => calls.push("clear-timer"),
		scheduleClose: () => calls.push("schedule-close"),
		submitAnswer: correct => calls.push(correct ? "answer-correct" : "answer-wrong"),
		useMonopolyClient: () => ({ rollDice: () => calls.push("roll") }),
		console,
	});
	return { handler, calls };
}

test("the quiz request releases the lock from clicking dice before the real roll", () => {
	const relative = path.resolve(__dirname, "../../src/core/monopoly-client/host-message-handlers.ts");
	const messageAst = ts.createSourceFile(relative, fs.readFileSync(relative, "utf8"), ts.ScriptTarget.Latest, true);
	const declaration = messageAst.statements.filter(ts.isVariableStatement)
		.flatMap(node => node.declarationList.declarations)
		.find(node => node.name.getText(messageAst) === "handleQuizRequest");
	let locked = true;
	const requests = [];
	const receive = evaluate(declaration.initializer.getText(messageAst) + ";", {
		useUtil: () => ({ cancelAnimation: () => { locked = false; } }),
		useEduQuiz: () => ({ openRequest: request => requests.push(request) }),
	});
	receive({});
	assert.equal(locked, true);
	receive({ data: { playerId: "child", timeoutId: "quiz", timeoutSeconds: 45, attempt: 1 } });
	assert.equal(locked, false);
	assert.equal(requests[0].timeoutId, "quiz");
});

test("answering correctly keeps the card-or-dice choice open", () => {
	const { handler, calls } = harness("handleSelect");
	handler(0);
	assert.ok(calls.includes("answer-correct"));
	assert.ok(!calls.includes("schedule-close"));
	assert.ok(!calls.includes("roll"));
});

test("choosing to use cards returns to the board without rolling", () => {
	const { handler, calls } = harness("handleClickedCorrect");
	handler();
	assert.ok(calls.includes("close"));
	assert.ok(!calls.includes("roll"));
});

test("only the explicit roll choice sends the dice command", () => {
	const { handler, calls } = harness("handleRollDice");
	handler();
	assert.deepEqual(calls, ["clear-timer", "close", "roll"]);
});

test("the card choice follows the answering player, not somebody else's hand", () => {
	const declaration = ast.statements.filter(ts.isVariableStatement)
		.flatMap(node => node.declarationList.declarations)
		.find(node => node.name.getText(ast) === "availableCardCount");
	assert.ok(declaration, "Missing current-player card count");
	const active = { value: { playerId: "child" } };
	const players = [
		{ id: "child", fortuneItems: [], chanceCards: [] },
		{ id: "friend", fortuneItems: [{ id: "remote-dice" }], chanceCards: [{ id: "chance" }] },
	];
	const count = evaluate(`${declaration.initializer.getText(ast)};`, {
		active,
		gameDataStore: { players },
		computed: getter => ({ get value() { return getter(); } }),
	});
	assert.equal(count.value, 0);
	players[0].fortuneItems.push({ id: "shield" });
	assert.equal(count.value, 1);
	players[0].chanceCards.push({ id: "bonus" });
	assert.equal(count.value, 2);
	active.value.playerId = "friend";
	assert.equal(count.value, 2);
	active.value.playerId = "missing";
	assert.equal(count.value, 0);
	assert.match(component, /v-if="availableCardCount > 0"/);
});