import { lajeApiRequest } from "./client";

interface DataResponse<DataType> {
  data: DataType;
}

interface WalkoverConfigurationInput {
  championshipSportId: string;
  seasonYear: number;
  walkoverWinnerPoints: number | null;
  walkoverWinnerSetCount: number | null;
  updateFinishedWalkovers: boolean;
}

function toError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }

  if (typeof error === "string") {
    return new Error(error);
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = error.message;

    if (typeof message === "string" && message.length > 0) {
      return new Error(message);
    }
  }

  return new Error("Ocorreu um erro inesperado ao acessar a API.");
}

export async function updateAwsSportDefaultMatchDuration(
  sportId: string,
  defaultMatchDurationMinutes: number,
): Promise<{ error: Error | null }> {
  try {
    await lajeApiRequest<DataResponse<Record<string, unknown>>>(
      `/sports/${encodeURIComponent(sportId)}/default-match-duration`,
      {
        method: "PATCH",
        body: JSON.stringify({ defaultMatchDurationMinutes }),
      },
    );
    return { error: null };
  } catch (error) {
    return { error: toError(error) };
  }
}

export async function updateAwsEstimatedStartTimeOnCards(
  championshipSportId: string,
  showEstimatedStartTimeOnCards: boolean,
): Promise<{ error: Error | null }> {
  try {
    await lajeApiRequest<DataResponse<Record<string, unknown>>>(
      `/championship-sports/${encodeURIComponent(championshipSportId)}/estimated-start-time`,
      {
        method: "PATCH",
        body: JSON.stringify({ showEstimatedStartTimeOnCards }),
      },
    );
    return { error: null };
  } catch (error) {
    return { error: toError(error) };
  }
}

export async function updateAwsWalkoverConfiguration(
  input: WalkoverConfigurationInput,
): Promise<{ data: { updated_matches_count: number } | null; error: Error | null }> {
  try {
    const response = await lajeApiRequest<DataResponse<{ updatedMatchesCount?: number }>>(
      `/championship-sports/${encodeURIComponent(input.championshipSportId)}/walkover-configuration`,
      {
        method: "PATCH",
        body: JSON.stringify({
          seasonYear: input.seasonYear,
          walkoverWinnerPoints: input.walkoverWinnerPoints,
          walkoverWinnerSetCount: input.walkoverWinnerSetCount,
          updateFinishedWalkovers: input.updateFinishedWalkovers,
        }),
      },
    );
    return {
      data: { updated_matches_count: response.data.updatedMatchesCount ?? 0 },
      error: null,
    };
  } catch (error) {
    return { data: null, error: toError(error) };
  }
}
