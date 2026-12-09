import { beforeEach, describe, expect, it, vi } from "vitest";
import { MatchManualRepresentationMode } from "@/lib/enums";

const { lajeApiRequestMock } = vi.hoisted(() => ({
  lajeApiRequestMock: vi.fn(),
}));

vi.mock("./client", () => ({
  lajeApiRequest: lajeApiRequestMock,
}));

import { updateSportsCoreMatchRepresentationMode } from "./sports-core";

describe("updateSportsCoreMatchRepresentationMode", () => {
  beforeEach(() => {
    lajeApiRequestMock.mockReset();
    lajeApiRequestMock.mockResolvedValue({ data: {} });
  });

  it("sends the selected representation mode through the LAJE API", async () => {
    await updateSportsCoreMatchRepresentationMode(
      "match-1",
      MatchManualRepresentationMode.CO,
    );

    expect(lajeApiRequestMock).toHaveBeenCalledWith(
      "/matches/match-1/representation-mode",
      {
        method: "PATCH",
        body: JSON.stringify({ representationMode: MatchManualRepresentationMode.CO }),
      },
    );
  });
});
