import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/config/environment", () => ({
  frontendEnvironment: {
    backendProvider: "aws",
    apiUrl: "https://api.example.com/api/v1",
  },
  isAwsBackendEnabled: () => true,
  isSupabaseBackendEnabled: () => false,
}));

import {
  changeDedicatedPassword,
  createDedicatedSession,
  deleteDedicatedSession,
  getDedicatedCurrentAdminAccount,
  refreshDedicatedSession,
  resolveDedicatedLoginState,
  setupDedicatedPassword,
  updateDedicatedCurrentAdminAccount,
} from "@/integrations/laje-api/auth";
import { lajeApiRequest, setLajeApiAccessToken } from "@/integrations/laje-api/client";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function dedicatedSessionResponse(accessToken = "access-token") {
  return {
    data: {
      accessToken,
      tokenType: "Bearer",
      expiresAt: "2026-12-01T19:00:00.000Z",
      user: {
        id: "00000000-0000-0000-0000-000000000001",
        name: "Admin",
        loginIdentifier: "admin",
        email: "admin@example.com",
        passwordStatus: "ACTIVE",
        themeModePreference: "auto",
        role: "admin",
        profile: { id: "00000000-0000-0000-0000-000000000002", name: "Administrador" },
        permissions: [{ scope: "control", level: "EDIT" }],
        canAccessAdminPanel: true,
      },
    },
  };
}

describe("laje-api auth integration", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    setLajeApiAccessToken(null);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normaliza o contrato de resolução do login administrativo", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        data: {
          loginIdentifier: "admin",
          passwordStatus: "ACTIVE",
        },
      }),
    );

    const state = await resolveDedicatedLoginState("admin");

    expect(state).toEqual({
      auth_email: "",
      login_identifier: "admin",
      password_status: "ACTIVE",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/auth/login-state",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      }),
    );
  });

  it("mantém o access token em memória e o propaga nas chamadas administrativas", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(dedicatedSessionResponse()))
      .mockResolvedValueOnce(jsonResponse({ data: [] }));

    const session = await createDedicatedSession("admin", "secret-password");
    await lajeApiRequest("/public/links/admin");

    expect(session.accessToken).toBe("access-token");
    expect(session).not.toHaveProperty("refreshToken");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.example.com/api/v1/public/links/admin",
      expect.objectContaining({
        credentials: "include",
        headers: expect.any(Headers),
      }),
    );

    const protectedRequest = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(new Headers(protectedRequest.headers).get("authorization")).toBe("Bearer access-token");
  });

  it("carrega os dados da conta administrativa usando a sessão dedicada", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { id: "admin-1", name: "Admin" } }));

    await expect(getDedicatedCurrentAdminAccount("account-token")).resolves.toEqual({
      id: "admin-1",
      name: "Admin",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/auth/me",
      expect.objectContaining({
        credentials: "include",
        headers: expect.any(Headers),
      }),
    );
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(request.headers).get("authorization")).toBe("Bearer account-token");
  });

  it("atualiza os dados da conta administrativa pela API dedicada", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { id: "admin-1", name: "Nome novo" } }));

    await expect(
      updateDedicatedCurrentAdminAccount(
        { name: "Nome novo", themeModePreference: "dark" },
        "account-token",
      ),
    ).resolves.toEqual({ id: "admin-1", name: "Nome novo" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/auth/me",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ name: "Nome novo", themeModePreference: "dark" }),
      }),
    );
  });

  it("define uma nova senha e guarda o token retornado em memória", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(dedicatedSessionResponse("setup-token")))
      .mockResolvedValueOnce(jsonResponse({ data: null }));

    const session = await setupDedicatedPassword("admin", "senha-nova-123");
    await lajeApiRequest("/public/links/admin");

    expect(session.accessToken).toBe("setup-token");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.example.com/api/v1/auth/password-setup",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ loginIdentifier: "admin", newPassword: "senha-nova-123" }),
      }),
    );
    const protectedRequest = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(new Headers(protectedRequest.headers).get("authorization")).toBe("Bearer setup-token");
  });

  it("atualiza a sessão após o refresh e limpa o token se o refresh falhar", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(dedicatedSessionResponse("refreshed-token")))
      .mockResolvedValueOnce(jsonResponse({ data: null }));

    await expect(refreshDedicatedSession()).resolves.toMatchObject({
      accessToken: "refreshed-token",
    });
    await lajeApiRequest("/public/links/admin");
    const refreshedRequest = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(new Headers(refreshedRequest.headers).get("authorization")).toBe(
      "Bearer refreshed-token",
    );

    setLajeApiAccessToken("expired-token");
    fetchMock.mockRejectedValueOnce(new Error("Sessão expirada"));
    await expect(refreshDedicatedSession()).rejects.toThrow("Sessão expirada");
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: null }));
    await lajeApiRequest("/public/links/admin");
    const anonymousRequest = fetchMock.mock.calls[3]?.[1] as RequestInit;
    expect(new Headers(anonymousRequest.headers).has("authorization")).toBe(false);
  });

  it("revoga a sessão atual e limpa o token mesmo quando a API falha", async () => {
    setLajeApiAccessToken("current-token");
    fetchMock.mockRejectedValueOnce(new Error("Falha ao revogar sessão"));

    await expect(deleteDedicatedSession("current-token")).rejects.toThrow(
      "Falha ao revogar sessão",
    );
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: null }));
    await lajeApiRequest("/public/links/admin");

    const request = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(new Headers(request.headers).has("authorization")).toBe(false);
  });

  it("altera a senha atual usando o token dedicado", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: null }));

    await expect(
      changeDedicatedPassword("account-token", "senha-atual", "senha-nova-123"),
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/v1/auth/password",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ currentPassword: "senha-atual", newPassword: "senha-nova-123" }),
      }),
    );
  });
});
