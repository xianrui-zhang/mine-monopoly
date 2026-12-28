import * as ts from "typescript";

export function compileTsToJs(code: string, types: string): string {
	types = types.replaceAll("declare", "");
	const fullCode = `${types}\n${code}`;

	// 编译选项，可以根据需求进行调整
	const compilerOptions: ts.TranspileOptions = {
		compilerOptions: {
			module: ts.ModuleKind.None,
			target: ts.ScriptTarget.ES2020,
			strict: true,
			esModuleInterop: true,
			removeComments: true,
			noEmitHelpers: true,
		},
	};

	// 使用 TypeScript 的 transpileModule 函数来编译代码
	const result = ts.transpileModule(fullCode, compilerOptions);

	// 返回编译后的 JavaScript 代码
	return result.outputText;
}
