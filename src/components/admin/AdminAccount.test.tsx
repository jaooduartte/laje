import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAccount } from "@/components/admin/AdminAccount";
import { ThemeMode } from "@/lib/enums";

const {
  mockGetDedicatedCurrentAdminAccount,
  mockUpdateDedicatedCurrentAdminAccount,
  mockSetPreferredThemeMode,
  mockToastError,
  mockToastSuccess,
  mockUseAuth,
} = vi.hoisted(() => ({
  mockGetDedicatedCurrentAdminAccount: vi.fn(),
  mockUpdateDedicatedCurrentAdminAccount: vi.fn(),
  mockSetPreferredThemeMode: vi.fn(),
  mockToastError: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockUseAuth: vi.fn(),
}));

vi.mock("@/components/theme/AutomaticThemeProvider", () => ({
  useAutomaticThemeContext: () => ({ setPreferredThemeMode: mockSetPreferredThemeMode }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: mockUseAuth,
}));

vi.mock("@/integrations/laje-api/auth", () => ({
  getDedicatedCurrentAdminAccount: mockGetDedicatedCurrentAdminAccount,
  updateDedicatedCurrentAdminAccount: mockUpdateDedicatedCurrentAdminAccount,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { error: mockToastError, success: mockToastSuccess },
}));

const currentAccount = {
  id: "admin-user-id",
  name: "João Duarte",
  loginIdentifier: "duarte",
  email: "admin@example.invalid",
  passwordStatus: "ACTIVE",
  themeModePreference: ThemeMode.LIGHT,
  role: "admin",
  profile: { id: "profile-id", name: "Admin" },
  permissions: [{ scope: "account", level: "EDIT" }],
  canAccessAdminPanel: true,
};

describe("AdminAccount with laje-api", () => {
  beforeEach(() => {
    mockUseAuth
      .mockReset()
      .mockReturnValue({ authSource: "laje-api", accessToken: "access-token" });
    mockGetDedicatedCurrentAdminAccount.mockResolvedValue(currentAccount);
    mockUpdateDedicatedCurrentAdminAccount.mockResolvedValue(currentAccount);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("loads the account data in the shared account form", async () => {
    render(<AdminAccount canManageAccount />);

    expect(await screen.findByDisplayValue("João Duarte")).toBeInTheDocument();
    expect(screen.getByDisplayValue("duarte")).toBeInTheDocument();
    expect(screen.getByLabelText("Nova senha")).toHaveAttribute("type", "password");
    expect(screen.getByRole("combobox")).toHaveTextContent("Claro");
    expect(screen.queryByText("laje-api")).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        "A autenticação e a troca de senha desta sessão são processadas pela API dedicada.",
      ),
    ).not.toBeInTheDocument();
  });

  it("saves the selected theme through the account API and applies it immediately", async () => {
    mockUpdateDedicatedCurrentAdminAccount.mockResolvedValue({
      ...currentAccount,
      themeModePreference: ThemeMode.DARK,
    });
    render(<AdminAccount canManageAccount />);

    await screen.findByDisplayValue("João Duarte");
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: "Escuro" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(mockUpdateDedicatedCurrentAdminAccount).toHaveBeenCalledWith(
        { themeModePreference: ThemeMode.DARK },
        "access-token",
      ),
    );
    expect(mockSetPreferredThemeMode).toHaveBeenCalledWith(ThemeMode.DARK);
    expect(mockToastSuccess).toHaveBeenCalledWith("Alterações salvas com sucesso.");
  });

  it("shows a readable message when the dedicated account cannot be loaded", async () => {
    mockGetDedicatedCurrentAdminAccount.mockRejectedValue("Falha inesperada");

    render(<AdminAccount canManageAccount />);

    expect(
      await screen.findByText("Não foi possível carregar a conta administrativa atual."),
    ).toBeInTheDocument();
    expect(mockToastError).toHaveBeenCalledWith("Não foi possível carregar sua conta.");
  });

  it("does not request account data without a dedicated access token", async () => {
    mockUseAuth.mockReturnValue({ authSource: "laje-api", accessToken: null });

    render(<AdminAccount canManageAccount />);

    expect(
      await screen.findByText("Não foi possível carregar a conta administrativa atual."),
    ).toBeInTheDocument();
    expect(mockGetDedicatedCurrentAdminAccount).not.toHaveBeenCalled();
  });

  it("keeps the form available and reports a dedicated account update failure", async () => {
    mockUpdateDedicatedCurrentAdminAccount.mockRejectedValue(new Error("API indisponível."));

    render(<AdminAccount canManageAccount />);

    fireEvent.change(await screen.findByLabelText("Nome"), {
      target: { value: "Nome atualizado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(mockUpdateDedicatedCurrentAdminAccount).toHaveBeenCalledWith(
        { name: "Nome atualizado" },
        "access-token",
      ),
    );
    expect(mockToastError).toHaveBeenCalledWith("API indisponível.");
    expect(screen.getByDisplayValue("Nome atualizado")).toBeInTheDocument();
  });
});
