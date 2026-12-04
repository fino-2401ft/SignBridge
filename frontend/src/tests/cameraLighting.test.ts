import { describe, test, expect } from "./testHarness";
import { assessFrameLuminance } from "../utils/cameraLighting";

describe("cameraLighting", () => {
  test("detects low-light frames below default threshold", () => {
    const dark = assessFrameLuminance([18, 24, 30, 22]);
    expect(dark.level).toBe("low");
    expect(dark.isLowLight).toBe(true);
    expect(dark.meanLuminance).toBeLessThan(55);
  });

  test("classifies well-lit and overexposed frames accurately", () => {
    const normal = assessFrameLuminance([110, 125, 130, 115]);
    expect(normal.level).toBe("normal");
    expect(normal.isLowLight).toBe(false);

    const bright = assessFrameLuminance([240, 250, 255]);
    expect(bright.level).toBe("overexposed");
    expect(bright.isLowLight).toBe(false);
  });

  test("handles empty sample lists gracefully without warning", () => {
    const empty = assessFrameLuminance([]);
    expect(empty.meanLuminance).toBe(0);
    expect(empty.level).toBe("normal");
    expect(empty.isLowLight).toBe(false);
  });
});
