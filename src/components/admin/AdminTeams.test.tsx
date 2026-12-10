import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { supabaseFrom, toastErrorMock } = vi.hoisted(() => ({
  supabaseFrom: vi.fn(),
  toastErrorMock: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { error: toastErrorMock, success: vi.fn() },
}));

vi.mock("@/config/environment", () => ({
  frontendEnvironment: {
    backendProvider: "aws",
    apiUrl: "https://api.example.com/api/v1",
  },
  isAwsBackendEnabled: () => true,
  isSupabaseBackendEnabled: () => false,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: supabaseFrom },
}));

import { AdminTeams } from "@/components/admin/AdminTeams";
import { TeamDivision } from "@/lib/enums";
import type { Team } from "@/lib/types";

const fetchMock = vi.fn();

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({ children, onSelect }: { children: ReactNode; onSelect?: () => void }) => (
    <button type="button" onClick={onSelect}>
      {children}
    </button>
  ),
}));

vi.mock("@/components/ui/select", async () => {
  const React = await import("react");
  const SelectContext = React.createContext<(value: string) => void>(() => undefined);

  return {
    Select: ({
      children,
      onValueChange,
    }: {
      children: ReactNode;
      onValueChange?: (value: string) => void;
    }) => (
      <SelectContext.Provider value={onValueChange ?? (() => undefined)}>
        <div>{children}</div>
      </SelectContext.Provider>
    ),
    SelectTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
    SelectContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    SelectItem: ({ children, value }: { children: ReactNode; value: string }) => {
      const onValueChange = React.useContext(SelectContext);
      return (
        <button type="button" onClick={() => onValueChange(value)}>
          {children}
        </button>
      );
    },
  };
});

function buildTeam(overrides: Partial<Team> & Pick<Team, "id" | "name">): Team {
  return {
    id: overrides.id,
    name: overrides.name,
    city: overrides.city ?? "Joinville",
    division:
      overrides.division === undefined ? TeamDivision.DIVISAO_PRINCIPAL : overrides.division,
    is_active: overrides.is_active ?? true,
    created_at: overrides.created_at ?? "2026-08-03T00:00:00.000Z",
  } as Team;
}

describe("AdminTeams", () => {
  it("filtra por padrão somente atléticas ativas", () => {
    render(
      <AdminTeams
        teams={[
          buildTeam({ id: "team-active", name: "Atlética Ativa", is_active: true }),
          buildTeam({ id: "team-inactive", name: "Atlética Inativa", is_active: false }),
        ]}
        onRefetch={vi.fn()}
        canManageTeams
      />,
    );

    expect(screen.getByText("Atlética Ativa")).toBeInTheDocument();
    expect(screen.queryByText("Atlética Inativa")).not.toBeInTheDocument();
  });

  it("deixa o card da atlética inativa mais apagado ao mostrar ativas e inativas", () => {
    render(
      <AdminTeams
        teams={[
          buildTeam({ id: "team-active", name: "Atlética Ativa", is_active: true }),
          buildTeam({ id: "team-inactive", name: "Atlética Inativa", is_active: false }),
        ]}
        onRefetch={vi.fn()}
        canManageTeams
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ativas e inativas" }));

    const inactiveCard = screen.getByText("Atlética Inativa").closest(".list-item-card");
    const activeCard = screen.getByText("Atlética Ativa").closest(".list-item-card");

    expect(inactiveCard).toHaveClass("opacity-70");
    expect(activeCard).not.toHaveClass("opacity-70");
  });

  it("filtra e pesquisa atléticas sem divisão pelo nome e cidade", () => {
    render(
      <AdminTeams
        teams={[
          buildTeam({
            id: "team-without-division",
            name: "Atlética Eventos",
            city: "Curitiba",
            division: null,
          }),
        ]}
        onRefetch={vi.fn()}
        canManageTeams
      />,
    );

    expect(screen.getAllByText("Sem divisão (somente eventos)")).toHaveLength(2);
    expect(screen.getByPlaceholderText("Buscar atlética por nome")).toHaveAttribute(
      "name",
      "teamSearch",
    );
    fireEvent.click(screen.getByRole("button", { name: "Sem divisão (somente eventos)" }));
    fireEvent.change(screen.getByPlaceholderText("Buscar atlética por nome"), {
      target: { value: "curitiba" },
    });
    expect(screen.getByText("Atlética Eventos")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Buscar atlética por nome"), {
      target: { value: "blumenau" },
    });
    expect(screen.queryByText("Atlética Eventos")).not.toBeInTheDocument();
  });
});

describe("AdminTeams AWS creation", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    supabaseFrom.mockReset();
    toastErrorMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("creates a team through laje-api with a city outside the former options", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: "5fc1e02d-2920-4e9b-b7f8-48e1c95febf3",
            name: "Atlética Exemplo",
            city: "Curitiba",
            division: TeamDivision.DIVISAO_ACESSO,
            isActive: true,
            createdAt: "2026-12-01T12:00:00.000Z",
          },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      ),
    );
    const onRefetch = vi.fn();

    render(<AdminTeams teams={[]} onRefetch={onRefetch} />);
    fireEvent.click(screen.getByRole("button", { name: "Criar atlética" }));
    fireEvent.change(screen.getByPlaceholderText("Nome da atlética"), {
      target: { value: "Atlética Exemplo" },
    });
    fireEvent.change(screen.getByPlaceholderText("Cidade"), {
      target: { value: "Curitiba" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar atlética" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    expect(fetchMock.mock.calls[0][0]).toBe("https://api.example.com/api/v1/teams");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: "Atlética Exemplo",
      city: "Curitiba",
      division: TeamDivision.DIVISAO_ACESSO,
    });
    expect(supabaseFrom).not.toHaveBeenCalled();
    expect(onRefetch).toHaveBeenCalledTimes(1);
  });

  it("keeps the create form usable when the AWS API returns an error", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "PERMISSION_DENIED", message: "Permissão insuficiente." },
        }),
        { status: 403, headers: { "content-type": "application/json" } },
      ),
    );

    render(<AdminTeams teams={[]} onRefetch={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Criar atlética" }));
    fireEvent.change(screen.getByPlaceholderText("Nome da atlética"), {
      target: { value: "Atlética Exemplo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar atlética" }));

    const submitButton = screen.getByRole("button", { name: "Criar atlética" });
    await waitFor(() => expect(submitButton).toBeEnabled());
    expect(supabaseFrom).not.toHaveBeenCalled();
  });

  it("requires a city before creating a team", () => {
    render(<AdminTeams teams={[]} onRefetch={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Criar atlética" }));
    fireEvent.change(screen.getByPlaceholderText("Nome da atlética"), {
      target: { value: "Atlética Exemplo" },
    });
    fireEvent.change(screen.getByPlaceholderText("Cidade"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Criar atlética" }));

    expect(toastErrorMock).toHaveBeenCalledWith("Informe a cidade da atlética.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("updates a team's division through laje-api", async () => {
    const team = buildTeam({ id: "team-aws", name: "Atlética Exemplo" });
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: team.id,
            name: team.name,
            city: team.city,
            division: TeamDivision.DIVISAO_ACESSO,
            isActive: true,
            createdAt: "2026-12-01T12:00:00.000Z",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const onRefetch = vi.fn();

    render(<AdminTeams teams={[team]} onRefetch={onRefetch} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    const divisionOptions = screen.getAllByRole("button", { name: "Divisão de Acesso" });
    fireEvent.click(divisionOptions[divisionOptions.length - 1]);
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    expect(fetchMock.mock.calls[0][0]).toBe(`https://api.example.com/api/v1/teams/${team.id}`);
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: team.name,
      city: team.city,
      division: TeamDivision.DIVISAO_ACESSO,
    });
    expect(supabaseFrom).not.toHaveBeenCalled();
    expect(onRefetch).toHaveBeenCalledTimes(1);
  });

  it("shows the API error when updating a team's division fails", async () => {
    const team = buildTeam({ id: "team-aws", name: "Atlética Exemplo" });
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "PERMISSION_DENIED", message: "Permissão insuficiente." },
        }),
        { status: 403, headers: { "content-type": "application/json" } },
      ),
    );

    render(<AdminTeams teams={[team]} onRefetch={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    const divisionOptions = screen.getAllByRole("button", { name: "Divisão de Acesso" });
    fireEvent.click(divisionOptions[divisionOptions.length - 1]!);
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledWith("Permissão insuficiente."));
    expect(supabaseFrom).not.toHaveBeenCalled();
  });

  it("deactivates a team through laje-api", async () => {
    const team = buildTeam({ id: "team-aws", name: "Atlética Exemplo" });
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: team.id,
            name: team.name,
            city: team.city,
            division: team.division,
            isActive: false,
            createdAt: "2026-12-01T12:00:00.000Z",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const onRefetch = vi.fn();

    render(<AdminTeams teams={[team]} onRefetch={onRefetch} />);
    fireEvent.click(screen.getByRole("button", { name: "Inativar" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    expect(fetchMock.mock.calls[0][0]).toBe(
      `https://api.example.com/api/v1/teams/${team.id}/active`,
    );
    expect(fetchMock.mock.calls[0][1].method).toBe("PATCH");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ isActive: false });
    expect(supabaseFrom).not.toHaveBeenCalled();
    expect(onRefetch).toHaveBeenCalledTimes(1);
  });
});
