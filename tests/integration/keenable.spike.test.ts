import { describe, expect, it } from "vitest";
import { createKeenableClient } from "@/connectors/keenable/client";

describe("Keenable connector", () => {
  it("uses keyless mode when no API key is configured", () => {
    const previous = process.env.KEENABLE_API_KEY;
    delete process.env.KEENABLE_API_KEY;

    try {
      expect(createKeenableClient().keyless).toBe(true);
    } finally {
      if (previous !== undefined) process.env.KEENABLE_API_KEY = previous;
    }
  });
});
