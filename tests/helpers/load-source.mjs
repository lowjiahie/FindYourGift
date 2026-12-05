import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

/** Run the actual TS/TSX module against controlled boundary dependencies. */
export function loadSource(path, dependencies, globals = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const loaded = { exports: {} };
  vm.runInNewContext(outputText, {
    module: loaded, exports: loaded.exports,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    ...globals,
  }, { filename: path });
  return loaded.exports;
}
