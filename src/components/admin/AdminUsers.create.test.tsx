import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminProfile } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  createAdminUserFromApi: vi.fn(),
  deleteAdminUsersFromApi: vi.fn(),
  fetchAdminDirectoryFromApi: vi.fn(),
  isAwsBackendEnabled: vi.fn(() => true),
  resetAdminUsersPasswordSetupFromApi: vi.fn(),
  supabaseRpc: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  updateAdminUserFromApi: vi.fn(),
}));

vi.mock("@/config/environment", () => ({
  isAwsBackendEnabled: mocks.isAwsBackendEnabled,
}));

vi.mock("@/integrations/laje-api/admin-runtime", () => ({
  createAdminUserFromApi: mocks.createAdminUserFromApi,
  deleteAdminUsersFromApi: mocks.deleteAdminUsersFromApi,
  fetchAdminDirectoryFromApi: mocks.fetchAdminDirectoryFromApi,
  resetAdminUsersPasswordSetupFromApi: mocks.resetAdminUsersPasswordSetupFromApi,
  updateAdminUserFromApi: mocks.updateAdminUserFromApi,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: mocks.supabaseRpc },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "current-admin-user" } }),
}));

vi.mock("@/components/online-visitors/OnlineVisitorsProvider", () => ({
  useOnlineVisitorsProviderContext: () => ({ siteTotalOnlineUserIds: [] }),
}));

vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}));

import { AdminUsers } from "@/components/admin/AdminUsers";

const PROFILE_ID = "fd7c85c2-02cb-4ea7-b483-5d7baf12e592";

function createProfile(): AdminProfile {
  return {
    profile_id: PROFILE_ID,
    profile_name: "Avaliadores",
    is_system: false,
    permissions: {} as AdminProfile["permissions"],
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
  };
}

function createUser() {
  return {
    user_id: "target-admin-user",
    name: "Usuário para excluir",
    email: null,
    login_identifier: "remover",
    password_status: "PENDING" as const,
    role: null,
    profile_id: PROFILE_ID,
    profile_name: "Avaliadores",
    created_at: "2026-12-01T00:00:00.000Z",
    last_sign_in_at: null,
  };
}

describe("AdminUsers in the AWS deployment", () => {
  beforeEach(() => {
    mocks.isAwsBackendEnabled.mockReset().mockReturnValue(true);
    mocks.createAdminUserFromApi.mockReset().mockResolvedValue("created-user-id");
    mocks.deleteAdminUsersFromApi.mockReset().mockResolvedValue(1);
    mocks.resetAdminUsersPasswordSetupFromApi.mockReset().mockResolvedValue(1);
    mocks.updateAdminUserFromApi.mockReset().mockResolvedValue(undefined);
    mocks.fetchAdminDirectoryFromApi.mockReset().mockResolvedValue({
      users: [createUser()],
      profiles: [createProfile()],
    });
    mocks.supabaseRpc.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("creates the user through laje-api without calling a Supabase RPC", async () => {
    render(<AdminUsers />);

    const openCreateUserButton = await screen.findByRole("button", { name: "Criar usuário" });
    await waitFor(() => expect(openCreateUserButton).toBeEnabled());
    fireEvent.click(openCreateUserButton);

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(screen.getByPlaceholderText("Nome do novo usuário"), {
      target: { value: "Avaliador TCC" },
    });
    fireEvent.change(screen.getByPlaceholderText("Login do novo usuário"), {
      target: { value: "TCC-Tester" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Criar usuário" }));

    await waitFor(() =>
      expect(mocks.createAdminUserFromApi).toHaveBeenCalledWith({
        name: "Avaliador TCC",
        loginIdentifier: "tcc-tester",
        profileId: PROFILE_ID,
      }),
    );

    expect(mocks.supabaseRpc).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Usuário administrativo criado com sucesso. A senha será definida no primeiro acesso.",
    );
  });

  it("keeps the Supabase creation fallback for non-AWS deployments", async () => {
    mocks.isAwsBackendEnabled.mockReturnValue(false);
    mocks.supabaseRpc.mockImplementation(async (functionName: string) => {
      if (functionName === "list_admin_users") {
        return { data: [createUser()], error: null };
      }

      if (functionName === "list_admin_profiles") {
        return { data: [createProfile()], error: null };
      }

      return { data: null, error: null };
    });

    render(<AdminUsers />);

    fireEvent.click(await screen.findByRole("button", { name: "Criar usuário" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(screen.getByPlaceholderText("Nome do novo usuário"), {
      target: { value: "Avaliador TCC" },
    });
    fireEvent.change(screen.getByPlaceholderText("Login do novo usuário"), {
      target: { value: "TCC-Tester" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Criar usuário" }));

    await waitFor(() =>
      expect(mocks.supabaseRpc).toHaveBeenCalledWith(
        "create_admin_user_with_access",
        expect.objectContaining({ _name: "Avaliador TCC", _login_identifier: "tcc-tester" }),
      ),
    );
    expect(mocks.createAdminUserFromApi).not.toHaveBeenCalled();
  });

  it("deletes selected users through laje-api without calling a Supabase RPC", async () => {
    render(<AdminUsers />);

    const userCheckboxes = await screen.findAllByRole("checkbox");
    fireEvent.click(userCheckboxes[1]);
    fireEvent.click(await screen.findByRole("button", { name: "Excluir selecionados (1)" }));

    const confirmation = await screen.findByRole("alertdialog");
    fireEvent.click(within(confirmation).getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() =>
      expect(mocks.deleteAdminUsersFromApi).toHaveBeenCalledWith(["target-admin-user"]),
    );

    expect(mocks.supabaseRpc).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Usuário removido com sucesso.");
  });

  it("resets selected user passwords through laje-api without calling a Supabase RPC", async () => {
    render(<AdminUsers />);

    const userCheckboxes = await screen.findAllByRole("checkbox");
    fireEvent.click(userCheckboxes[1]);
    fireEvent.click(await screen.findByRole("button", { name: "Resetar senhas (1)" }));

    const confirmation = await screen.findByRole("alertdialog");
    fireEvent.click(within(confirmation).getByRole("button", { name: "Confirmar reset" }));

    await waitFor(() =>
      expect(mocks.resetAdminUsersPasswordSetupFromApi).toHaveBeenCalledWith(["target-admin-user"]),
    );

    expect(mocks.supabaseRpc).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Usuário marcado como pendente para criar uma nova senha.",
    );
  });

  it("updates a user's name through laje-api without calling a Supabase RPC", async () => {
    render(<AdminUsers />);

    const actionButtons = await screen.findAllByRole("button", {
      name: "Ações do usuário Usuário para excluir",
    });
    fireEvent.keyDown(actionButtons[0], { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Editar" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Nome"), {
      target: { value: "Nome atualizado" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(mocks.updateAdminUserFromApi).toHaveBeenCalledWith("target-admin-user", {
        name: "Nome atualizado",
      }),
    );

    expect(mocks.supabaseRpc).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Alterações salvas com sucesso.");
  });

  it("updates a user's access profile and password through laje-api without a Supabase RPC", async () => {
    const nextProfileId = "d3724cef-bc12-46e7-bb02-a60ef8daf92b";
    mocks.fetchAdminDirectoryFromApi.mockResolvedValue({
      users: [createUser()],
      profiles: [
        createProfile(),
        {
          ...createProfile(),
          profile_id: nextProfileId,
          profile_name: "Operações",
        },
      ],
    });
    render(<AdminUsers />);

    const actionButtons = await screen.findAllByRole("button", {
      name: "Ações do usuário Usuário para excluir",
    });
    fireEvent.keyDown(actionButtons[0], { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Editar" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByLabelText("Perfil de acesso"));
    fireEvent.click(await screen.findByRole("option", { name: "Operações" }));
    fireEvent.change(within(dialog).getByLabelText("Nova senha"), {
      target: { value: "senha-segura-123" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(mocks.updateAdminUserFromApi).toHaveBeenCalledWith("target-admin-user", {
        profileId: nextProfileId,
        newPassword: "senha-segura-123",
      }),
    );

    expect(mocks.supabaseRpc).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Alterações salvas com sucesso.");
  });

  it("reports API failures while editing a user without falling back to Supabase", async () => {
    mocks.updateAdminUserFromApi.mockRejectedValue(new Error("API indisponível."));
    render(<AdminUsers />);

    const actionButtons = await screen.findAllByRole("button", {
      name: "Ações do usuário Usuário para excluir",
    });
    fireEvent.keyDown(actionButtons[0], { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Editar" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Nome"), {
      target: { value: "Nome atualizado" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("API indisponível."));
    expect(mocks.supabaseRpc).not.toHaveBeenCalled();
  });

  it("rejects login changes in the AWS deployment without calling Supabase", async () => {
    render(<AdminUsers />);

    const actionButtons = await screen.findAllByRole("button", {
      name: "Ações do usuário Usuário para excluir",
    });
    fireEvent.keyDown(actionButtons[0], { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Editar" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Login"), {
      target: { value: "novo-login" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Alterar o login ainda não está disponível neste deployment AWS.",
      ),
    );
    expect(mocks.updateAdminUserFromApi).not.toHaveBeenCalled();
    expect(mocks.supabaseRpc).not.toHaveBeenCalled();
  });

  it("keeps the Supabase edit fallback for non-AWS deployments", async () => {
    const nextProfileId = "d3724cef-bc12-46e7-bb02-a60ef8daf92b";
    mocks.isAwsBackendEnabled.mockReturnValue(false);
    mocks.supabaseRpc.mockImplementation(async (functionName: string) => {
      if (functionName === "list_admin_users") {
        return { data: [createUser()], error: null };
      }

      if (functionName === "list_admin_profiles") {
        return {
          data: [
            createProfile(),
            { ...createProfile(), profile_id: nextProfileId, profile_name: "Operações" },
          ],
          error: null,
        };
      }

      return { data: null, error: null };
    });

    render(<AdminUsers />);

    const actionButtons = await screen.findAllByRole("button", {
      name: "Ações do usuário Usuário para excluir",
    });
    fireEvent.keyDown(actionButtons[0], { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Editar" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Nome"), {
      target: { value: "Nome atualizado" },
    });
    fireEvent.change(within(dialog).getByLabelText("Login"), {
      target: { value: "legacy-login" },
    });
    fireEvent.click(within(dialog).getByLabelText("Perfil de acesso"));
    fireEvent.click(await screen.findByRole("option", { name: "Operações" }));
    fireEvent.change(within(dialog).getByLabelText("Nova senha"), {
      target: { value: "senha-segura-123" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(mocks.supabaseRpc).toHaveBeenCalledWith(
        "admin_update_user_name",
        expect.objectContaining({ _target_user_id: "target-admin-user", _name: "Nome atualizado" }),
      ),
    );
    expect(mocks.supabaseRpc).toHaveBeenCalledWith(
      "admin_update_user_login_identifier",
      expect.objectContaining({
        _target_user_id: "target-admin-user",
        _login_identifier: "legacy-login",
      }),
    );
    expect(mocks.supabaseRpc).toHaveBeenCalledWith(
      "admin_set_user_access",
      expect.objectContaining({ _target_user_id: "target-admin-user", _profile_id: nextProfileId }),
    );
    expect(mocks.supabaseRpc).toHaveBeenCalledWith(
      "admin_update_user_password",
      expect.objectContaining({
        _target_user_id: "target-admin-user",
        _new_password: "senha-segura-123",
      }),
    );
    expect(mocks.updateAdminUserFromApi).not.toHaveBeenCalled();
  });

  it("keeps the Supabase reset and delete fallbacks for non-AWS deployments", async () => {
    mocks.isAwsBackendEnabled.mockReturnValue(false);
    mocks.supabaseRpc.mockImplementation(async (functionName: string) => {
      if (functionName === "list_admin_users") {
        return { data: [createUser()], error: null };
      }

      if (functionName === "list_admin_profiles") {
        return { data: [createProfile()], error: null };
      }

      return { data: 1, error: null };
    });
    render(<AdminUsers />);

    let userCheckboxes = await screen.findAllByRole("checkbox");
    fireEvent.click(userCheckboxes[1]!);
    fireEvent.click(await screen.findByRole("button", { name: "Resetar senhas (1)" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar reset" }));

    await waitFor(() =>
      expect(mocks.supabaseRpc).toHaveBeenCalledWith("admin_reset_users_password_setup", {
        _target_user_ids: ["target-admin-user"],
      }),
    );

    userCheckboxes = await screen.findAllByRole("checkbox");
    fireEvent.click(userCheckboxes[1]!);
    fireEvent.click(await screen.findByRole("button", { name: "Excluir selecionados (1)" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() =>
      expect(mocks.supabaseRpc).toHaveBeenCalledWith("admin_delete_users", {
        _target_user_ids: ["target-admin-user"],
      }),
    );
    expect(mocks.deleteAdminUsersFromApi).not.toHaveBeenCalled();
    expect(mocks.resetAdminUsersPasswordSetupFromApi).not.toHaveBeenCalled();
  });
});
