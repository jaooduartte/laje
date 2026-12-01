import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  updateAwsEstimatedStartTimeOnCards,
  updateAwsSportDefaultMatchDuration,
  updateAwsWalkoverConfiguration,
} from "@/integrations/laje-api/sports-admin";

const { lajeApiRequestMock } = vi.hoisted(() => ({ lajeApiRequestMock: vi.fn() }));

vi.mock("@/integrations/laje-api/client", () => ({
  lajeApiRequest: (...args: unknown[]) => lajeApiRequestMock(...args),
}));

describe("sports administration API", () => {
  beforeEach(() => {
    lajeApiRequestMock.mockReset();
  });

  it("updates the global default match duration", async () => {
    lajeApiRequestMock.mockResolvedValue({ data: {} });

    await expect(updateAwsSportDefaultMatchDuration("sport-1", 45)).resolves.toEqual({
      error: null,
    });
    expect(lajeApiRequestMock).toHaveBeenCalledWith("/sports/sport-1/default-match-duration", {
      method: "PATCH",
      body: JSON.stringify({ defaultMatchDurationMinutes: 45 }),
    });
  });

  it("updates the estimated start time preference for cards", async () => {
    lajeApiRequestMock.mockResolvedValue({ data: {} });

    await expect(updateAwsEstimatedStartTimeOnCards("championship-sport-1", true)).resolves.toEqual(
      { error: null },
    );
    expect(lajeApiRequestMock).toHaveBeenCalledWith(
      "/championship-sports/championship-sport-1/estimated-start-time",
      { method: "PATCH", body: JSON.stringify({ showEstimatedStartTimeOnCards: true }) },
    );
  });

  it("maps walkover recalculation results to the existing admin contract", async () => {
    lajeApiRequestMock.mockResolvedValue({ data: { updatedMatchesCount: 3 } });

    await expect(
      updateAwsWalkoverConfiguration({
        championshipSportId: "championship-sport-1",
        seasonYear: 2026,
        walkoverWinnerPoints: 5,
        walkoverWinnerSetCount: null,
        updateFinishedWalkovers: true,
      }),
    ).resolves.toEqual({ data: { updated_matches_count: 3 }, error: null });
    expect(lajeApiRequestMock).toHaveBeenCalledWith(
      "/championship-sports/championship-sport-1/walkover-configuration",
      {
        method: "PATCH",
        body: JSON.stringify({
          seasonYear: 2026,
          walkoverWinnerPoints: 5,
          walkoverWinnerSetCount: null,
          updateFinishedWalkovers: true,
        }),
      },
    );
  });

  it("returns API failures to the admin form", async () => {
    lajeApiRequestMock.mockRejectedValue(new Error("Falha da API"));

    await expect(updateAwsSportDefaultMatchDuration("sport-1", 45)).resolves.toEqual({
      error: new Error("Falha da API"),
    });
  });

  it("preserves messages from rejected API error objects", async () => {
    lajeApiRequestMock.mockRejectedValue({ message: "Permissão negada" });

    await expect(updateAwsSportDefaultMatchDuration("sport-1", 45)).resolves.toEqual({
      error: new Error("Permissão negada"),
    });
  });

  it("uses a readable fallback for unexpected API error values", async () => {
    lajeApiRequestMock.mockRejectedValue({ code: "NETWORK_FAILURE" });

    await expect(updateAwsSportDefaultMatchDuration("sport-1", 45)).resolves.toEqual({
      error: new Error("Ocorreu um erro inesperado ao acessar a API."),
    });
  });

  it("preserves rejected string errors", async () => {
    lajeApiRequestMock.mockRejectedValue("Falha inesperada");

    await expect(updateAwsSportDefaultMatchDuration("sport-1", 45)).resolves.toEqual({
      error: new Error("Falha inesperada"),
    });
  });
});
