import { describe, test, expect } from "./testHarness";
import {
  normalizeHandLandmarks,
  computeBoundingBox,
  evaluateHandSafeZone,
} from "../utils/landmarkNormalizer";
import type { LandmarkPoint } from "../utils/landmarkNormalizer";

describe("landmarkNormalizer", () => {
  function makeMockHand(): LandmarkPoint[] {
    const points: LandmarkPoint[] = [];
    for (let i = 0; i < 21; i++) {
      points.push({ x: 100 + i * 5, y: 200 + i * 5, z: i * 0.1 });
    }
    return points;
  }

  function makeNormalizedUnitHand(offsetX = 0.3, offsetY = 0.3): LandmarkPoint[] {
    const points: LandmarkPoint[] = [];
    for (let i = 0; i < 21; i++) {
      points.push({ x: offsetX + i * 0.015, y: offsetY + i * 0.015 });
    }
    return points;
  }

  test("rejects invalid hand array with fewer than 21 keypoints", () => {
    const invalid = [{ x: 10, y: 10 }];
    const normalized = normalizeHandLandmarks(invalid);
    expect(normalized).toBeNull();
  });

  test("translates wrist to coordinate (0, 0) upon normalization", () => {
    const hand = makeMockHand();
    const normalized = normalizeHandLandmarks(hand);
    expect(normalized).not.toBeNull();
    if (normalized) {
      expect(normalized.points[0]?.x).toBe(0);
      expect(normalized.points[0]?.y).toBe(0);
      expect(normalized.palmSize).toBeGreaterThan(0);
    }
  });

  test("calculates accurate bounding box enclosing landmarks", () => {
    const hand = makeMockHand();
    const bbox = computeBoundingBox(hand);
    expect(bbox.maxX).toBeGreaterThanOrEqual(bbox.minX);
    expect(bbox.maxY).toBeGreaterThanOrEqual(bbox.minY);
    expect(bbox.minX).toBe(100);
  });

  test("marks centered 21-point hand inside safe zone as ok", () => {
    const centered = makeNormalizedUnitHand(0.3, 0.3);
    const evalResult = evaluateHandSafeZone(centered, 0.08);
    expect(evalResult.status).toBe("ok");
    expect(evalResult.inBounds).toBe(true);
    expect(evalResult.hintKey).toBe("ok");
  });

  test("flags partial keypoints and out-of-bounds edges in safe zone evaluation", () => {
    const partial = makeNormalizedUnitHand(0.3, 0.3).slice(0, 10);
    const partialResult = evaluateHandSafeZone(partial);
    expect(partialResult.status).toBe("partial");
    expect(partialResult.inBounds).toBe(false);

    const clippedLeft = makeNormalizedUnitHand(0.02, 0.3);
    const clippedResult = evaluateHandSafeZone(clippedLeft, 0.08);
    expect(clippedResult.status).toBe("out_of_bounds");
    expect(clippedResult.inBounds).toBe(false);
    expect(clippedResult.marginRatio.left).toBeLessThan(0);
    expect(clippedResult.hintKey).toBe("move_center");
  });
});
