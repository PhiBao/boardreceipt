import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target;
    if (specifier.startsWith("@/")) {
      target = pathToFileURL(path.join(root, "src", specifier.slice(2))).href;
    } else if (specifier.startsWith("@fixtures/")) {
      target = pathToFileURL(path.join(root, "fixtures", specifier.slice("@fixtures/".length))).href;
    } else if (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) {
      target = new URL(specifier, context.parentURL).href;
    } else {
      return nextResolve(specifier, context);
    }

    const url = new URL(target);
    const candidates = [
      url.href,
      `${url.href}.ts`,
      `${url.href}.tsx`,
      new URL(`${url.pathname}/index.ts`, url).href,
      new URL(`${url.pathname}/index.tsx`, url).href,
    ];
    for (const candidate of candidates) {
      if (existsSync(new URL(candidate)) && statSync(new URL(candidate)).isFile()) {
        return { url: candidate, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});
