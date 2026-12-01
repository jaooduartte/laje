import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/config/environment", () => ({
  frontendEnvironment: {
    backendProvider: "aws",
    apiUrl: "https://api.example.com/api/v1",
  },
  isAwsBackendEnabled: () => true,
}));

import {
  createAdminUserFromApi,
  deleteAdminUsersFromApi,
  resetAdminUsersPasswordSetupFromApi,
  updateAdminUserFromApi,
} from "@/integrations/laje-api/admin-runtime";
import { setLajeApiAccessToken } from "@/integrations/laje-api/client";

const fetchMock = vi.fn();

describe("createAdminUserFromApi", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    setLajeApiAccessToken("synthetic-access-token");
  });

  afterEach(() => {
    setLajeApiAccessToken(null);
    vi.unstubAllGlobals();
  });

  it("creates an administrative user through the authenticated API endpoint", async () => {
    const userId = "b37e22a1-8181-43b2-98a1-29db7e864f0a";
    fetchMock.mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ data: { userId } }),
    });

    await expect(
      createAdminUserFromApi({
        name: "Avaliador TCC",
        loginIdentifier: "tcc-tester",
        profileId: "fd7c85c2-02cb-4ea7-b483-5d7baf12e592",
      }),
    ).resolves.toBe(userId);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.example.com/api/v1/admin-runtime/users");
    const requestInit = fetchMock.mock.calls[0][1] as RequestInit;
    const requestHeaders = new Headers(requestInit.headers);
    expect(requestInit).toMatchObject({
      method: "POST",
      body: JSON.stringify({
        name: "Avaliador TCC",
        loginIdentifier: "tcc-tester",
        profileId: "fd7c85c2-02cb-4ea7-b483-5d7baf12e592",
      }),
    });
    expect(requestHeaders.get("authorization")).toBe("Bearer synthetic-access-token");
    expect(requestHeaders.get("content-type")).toBe("application/json");
  });

  it("deletes administrative users through the authenticated API endpoint", async () => {
    const targetUserIds = ["f121bcab-e676-4ed6-a15a-faddd651a078"];
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { deletedCount: 1 } }),
    });

    await expect(deleteAdminUsersFromApi(targetUserIds)).resolves.toBe(1);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.example.com/api/v1/admin-runtime/users");
    const requestInit = fetchMock.mock.calls[0][1] as RequestInit;
    expect(requestInit).toMatchObject({
      method: "DELETE",
      body: JSON.stringify({ targetUserIds }),
    });
    expect(new Headers(requestInit.headers).get("authorization")).toBe(
      "Bearer synthetic-access-token",
    );
  });

  it("resets selected users through the authenticated API endpoint", async () => {
    const targetUserIds = ["f121bcab-e676-4ed6-a15a-faddd651a078"];
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { resetCount: 1 } }),
    });

    await expect(resetAdminUsersPasswordSetupFromApi(targetUserIds)).resolves.toBe(1);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api.example.com/api/v1/admin-runtime/users/password-setup/reset",
    );
    const requestInit = fetchMock.mock.calls[0][1] as RequestInit;
    expect(requestInit).toMatchObject({
      method: "POST",
      body: JSON.stringify({ targetUserIds }),
    });
    expect(new Headers(requestInit.headers).get("authorization")).toBe(
      "Bearer synthetic-access-token",
    );
  });

  it("updates administrative user details through the authenticated API endpoint", async () => {
    const userId = "f121bcab-e676-4ed6-a15a-faddd651a078";
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { updated: true } }),
    });

    const updates = {
      name: "Nome atualizado",
      profileId: "d3724cef-bc12-46e7-bb02-a60ef8daf92b",
      newPassword: "senha-segura-123",
    };

    await expect(updateAdminUserFromApi(userId, updates)).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `https://api.example.com/api/v1/admin-runtime/users/${userId}`,
    );
    const requestInit = fetchMock.mock.calls[0][1] as RequestInit;
    expect(requestInit).toMatchObject({
      method: "PATCH",
      body: JSON.stringify(updates),
    });
    expect(new Headers(requestInit.headers).get("authorization")).toBe(
      "Bearer synthetic-access-token",
    );
  });
});
