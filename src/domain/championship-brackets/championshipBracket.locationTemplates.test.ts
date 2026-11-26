import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isAwsBackendEnabled: vi.fn(),
  lajeApiRequest: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/config/environment", () => ({
  isAwsBackendEnabled: mocks.isAwsBackendEnabled,
}));

vi.mock("@/integrations/laje-api/client", () => ({
  lajeApiRequest: mocks.lajeApiRequest,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.from,
    rpc: mocks.rpc,
  },
}));

import {
  deleteChampionshipBracketLocationTemplate,
  saveChampionshipBracketLocationTemplate,
} from "@/domain/championship-brackets/championshipBracket.repository";

describe("AWS championship bracket location templates", () => {
  beforeEach(() => {
    mocks.isAwsBackendEnabled.mockReset().mockReturnValue(true);
    mocks.lajeApiRequest.mockReset();
    mocks.from.mockReset();
    mocks.rpc.mockReset();
  });

  it("salva um local pela operação autenticada da API", async () => {
    const templateId = "b742e232-4c2f-48b2-9ed1-97db503db932";
    const payload = {
      id: undefined,
      name: "Centro Esportivo",
      courts: [
        {
          id: "court-local",
          name: "Quadra 1",
          position: 1,
          sport_ids: ["2ab43085-b833-48da-a716-932008cf2d72"],
        },
      ],
    };
    mocks.lajeApiRequest.mockResolvedValue({ data: templateId });

    const result = await saveChampionshipBracketLocationTemplate(payload);

    expect(result).toEqual({ data: templateId, error: null });
    expect(mocks.lajeApiRequest).toHaveBeenCalledWith(
      "/bracket-operations/location-template-save",
      {
        method: "POST",
        body: JSON.stringify({
          input: {
            id: null,
            name: "Centro Esportivo",
            courts: [
              {
                name: "Quadra 1",
                sport_ids: ["2ab43085-b833-48da-a716-932008cf2d72"],
              },
            ],
          },
        }),
      },
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("exclui um local pela operação autenticada da API", async () => {
    const templateId = "b742e232-4c2f-48b2-9ed1-97db503db932";
    mocks.lajeApiRequest.mockResolvedValue({ data: templateId });

    const result = await deleteChampionshipBracketLocationTemplate(templateId);

    expect(result).toEqual({ error: null });
    expect(mocks.lajeApiRequest).toHaveBeenCalledWith(
      "/bracket-operations/location-template-delete",
      {
        method: "POST",
        body: JSON.stringify({ input: { id: templateId } }),
      },
    );
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
