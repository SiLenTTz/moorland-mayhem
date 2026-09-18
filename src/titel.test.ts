import { describe, expect, it } from "vitest";
import { titel } from "./main";

describe("titel", () => {
  it("nennt das Spiel", () => {
    expect(titel()).toContain("Featherstorm");
  });
});
