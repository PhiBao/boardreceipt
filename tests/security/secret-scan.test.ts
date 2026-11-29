import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const textExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".json", ".md", ".yml", ".yaml", ".toml", ".sql", ".css", ".example"]);

describe("repository secret scan", () => {
  it("keeps .env ignored and untracked", () => {
    const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n");
    expect(tracked).not.toContain(".env");
    expect(readFileSync(".gitignore", "utf8").split("\n")).toContain(".env");
  });

  it("finds no credential patterns in tracked text files", () => {
    const files = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter((file) => {
      const dot = file.lastIndexOf(".");
      return dot >= 0 && textExtensions.has(file.slice(dot));
    });
    const patterns = [
      /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
      /slr_live_[A-Za-z0-9_-]+/,
      /v1\.[A-Za-z0-9_-]{20,}/,
      /AKIA[0-9A-Z]{16}/,
      /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    ];
    const offenders: string[] = [];
    for (const file of files) {
      if (!existsSync(file)) continue;
      const text = readFileSync(file, "utf8");
      if (patterns.some((pattern) => pattern.test(text))) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});
