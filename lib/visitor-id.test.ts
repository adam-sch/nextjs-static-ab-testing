import { describe, expect, it } from "vitest";
import { createVisitorId, parseVisitorId } from "@/lib/visitor-id";

describe("visitor ID", () => {
  it("creates IDs that parse back unchanged", () => {
    const id = createVisitorId();

    expect(parseVisitorId(id)).toBe(id);
  });

  it("creates a different ID each time", () => {
    expect(createVisitorId()).not.toBe(createVisitorId());
  });

  it.each([undefined, "", "not-a-uuid", "6FFB6436-68E6-4522-BBB0-5559B3D6A7CE", "6ffb6436-68e6-1522-bbb0-5559b3d6a7ce"])(
    "rejects %j",
    (value) => {
      expect(parseVisitorId(value)).toBeUndefined();
    },
  );
});
