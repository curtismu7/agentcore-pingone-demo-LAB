import { describe, expect, it } from "vitest";
import { promptOf } from "./AgentRunTab.jsx";

describe("Agent run prompt adapter", () => {
  it("uses one wording for the chips and All prompts, and no invented scenario mapping", () => {
    expect(promptOf({ id: "allowed", title: "Allowed: act.sub matches" })).toBe("Run allowed: act.sub matches");
    expect(promptOf({ id: "act-text", title: 'Denied: act emitted as the text "{}"' })).toBe('Run denied: act emitted as the text "{}"');
  });
});
