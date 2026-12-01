import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminSports } from "@/components/admin/AdminSports";
import {
  ChampionshipCode,
  ChampionshipSportNaipeMode,
  ChampionshipSportResultRule,
  ChampionshipSportTieBreakerRule,
  ChampionshipStatus,
} from "@/lib/enums";
import type { Championship, ChampionshipSport, Sport } from "@/lib/types";

const {
  championshipSportsUpdateMock,
  sportsUpdateMock,
  rpcMock,
  isAwsBackendEnabledMock,
  updateBracketLocationSportPrioritiesMock,
  updateAwsEstimatedStartTimeOnCardsMock,
  updateAwsSportDefaultMatchDurationMock,
  updateAwsWalkoverConfigurationMock,
} = vi.hoisted(() => ({
  championshipSportsUpdateMock: vi.fn(),
  sportsUpdateMock: vi.fn(),
  rpcMock: vi.fn(),
  isAwsBackendEnabledMock: vi.fn(() => false),
  updateBracketLocationSportPrioritiesMock: vi.fn(),
  updateAwsEstimatedStartTimeOnCardsMock: vi.fn(),
  updateAwsSportDefaultMatchDurationMock: vi.fn(),
  updateAwsWalkoverConfigurationMock: vi.fn(),
}));

vi.mock("@/config/environment", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config/environment")>();
  return { ...actual, isAwsBackendEnabled: isAwsBackendEnabledMock };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: vi.fn((table: string) => {
      if (table == "championship_sports") {
        return {
          update: (...args: unknown[]) => championshipSportsUpdateMock(...args),
        };
      }

      if (table == "sports") {
        return {
          update: (...args: unknown[]) => sportsUpdateMock(...args),
        };
      }

      return {};
    }),
  },
}));

vi.mock("@/domain/championship-brackets/championshipBracket.repository", () => ({
  updateBracketLocationSportPriorities: (...args: unknown[]) =>
    updateBracketLocationSportPrioritiesMock(...args),
}));

vi.mock("@/integrations/laje-api/sports-admin", () => ({
  updateAwsEstimatedStartTimeOnCards: (...args: unknown[]) =>
    updateAwsEstimatedStartTimeOnCardsMock(...args),
  updateAwsSportDefaultMatchDuration: (...args: unknown[]) =>
    updateAwsSportDefaultMatchDurationMock(...args),
  updateAwsWalkoverConfiguration: (...args: unknown[]) =>
    updateAwsWalkoverConfigurationMock(...args),
}));

describe("AdminSports", () => {
  const championship: Championship = {
    id: "championship-1",
    code: ChampionshipCode.SOCIETY,
    name: "Copa Laje Society",
    status: ChampionshipStatus.UPCOMING,
    current_season_year: 2026,
    uses_divisions: true,
    default_location: null,
    created_at: "2026-06-15T00:00:00.000Z",
  };

  const sports: Sport[] = [
    {
      id: "sport-1",
      name: "Futebol Society",
      default_match_duration_minutes: 40,
      created_at: "2026-06-15T00:00:00.000Z",
    },
  ];

  const championshipSports: ChampionshipSport[] = [
    {
      id: "championship-sport-1",
      championship_id: championship.id,
      sport_id: "sport-1",
      naipe_mode: ChampionshipSportNaipeMode.MASCULINO_FEMININO,
      result_rule: ChampionshipSportResultRule.POINTS,
      supports_cards: true,
      tie_breaker_rule: ChampionshipSportTieBreakerRule.FUTEBOL_SOCIETY,
      default_match_duration_minutes: 30,
      show_estimated_start_time_on_cards: true,
      points_win: 3,
      points_draw: 1,
      points_loss: 0,
      created_at: "2026-06-15T00:00:00.000Z",
      walkover_winner_points: 3,
      walkover_winner_set_count: 1,
      awards_include_knockout_phase: true,
      supports_individual_awards: true,
    },
  ];

  beforeEach(() => {
    championshipSportsUpdateMock.mockReset();
    sportsUpdateMock.mockReset();
    rpcMock.mockReset();
    isAwsBackendEnabledMock.mockReturnValue(false);
    updateBracketLocationSportPrioritiesMock.mockReset();
    updateBracketLocationSportPrioritiesMock.mockResolvedValue({ error: null });
    updateAwsEstimatedStartTimeOnCardsMock.mockReset();
    updateAwsEstimatedStartTimeOnCardsMock.mockResolvedValue({ error: null });
    updateAwsSportDefaultMatchDurationMock.mockReset();
    updateAwsSportDefaultMatchDurationMock.mockResolvedValue({ error: null });
    updateAwsWalkoverConfigurationMock.mockReset();
    updateAwsWalkoverConfigurationMock.mockResolvedValue({
      data: { updated_matches_count: 0 },
      error: null,
    });
    championshipSportsUpdateMock.mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    });
    sportsUpdateMock.mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    });
    rpcMock.mockResolvedValue({
      data: { updated_matches_count: 0 },
      error: null,
    });
  });

  it("prioriza o valor salvo em sports para preencher a duração da modalidade", () => {
    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    expect(screen.getByDisplayValue("40")).toBeInTheDocument();
  });

  it("exibe a nova nomenclatura e os critérios de premiação", () => {
    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    expect(screen.getByText("Cadastro de atletas na súmula")).toBeInTheDocument();
    expect(
      screen.getByText("Contabilização de prêmios (artilheiro e melhor defesa)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Critérios de premiação")).toBeInTheDocument();
    expect(
      screen.getByText(/Com a opção desligada, a apuração considera somente a fase de grupos\./),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /só entram no ranking atléticas e jogadores de atléticas que disputaram ao menos um jogo eliminatório válido\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText((_, element) => {
        const textContent = element?.textContent?.trim() ?? "";
        const childHasSameText = Array.from(element?.children ?? []).some((child) =>
          child.textContent?.trim().includes("equipe que avançou mais longe no campeonato"),
        );

        return (
          element?.tagName == "P" &&
          textContent.includes("equipe que avançou mais longe no campeonato") &&
          !childHasSameText
        );
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Melhor defesa:/)).toBeInTheDocument();
    expect(
      screen.getByText(/A plataforma define a atlética vencedora da melhor defesa/),
    ).toBeInTheDocument();
  });

  it("não exibe blocos de premiação para modalidades do Interlaje", () => {
    const interlajeChampionship: Championship = {
      ...championship,
      code: ChampionshipCode.INTERLAJE,
      name: "Interlaje",
    };

    render(
      <AdminSports
        sports={[
          {
            id: "sport-basket",
            name: "Basquetebol",
            default_match_duration_minutes: 35,
            created_at: "2026-06-15T00:00:00.000Z",
          },
        ]}
        championshipSports={[
          {
            ...championshipSports[0],
            championship_id: interlajeChampionship.id,
            sport_id: "sport-basket",
            supports_cards: false,
            tie_breaker_rule: ChampionshipSportTieBreakerRule.STANDARD,
            supports_individual_awards: false,
            awards_include_knockout_phase: false,
          },
        ]}
        selectedChampionship={interlajeChampionship}
      />,
    );

    expect(screen.queryByText("Cadastro de atletas na súmula")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Contabilização de prêmios (artilheiro e melhor defesa)"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Critérios de premiação")).not.toBeInTheDocument();
  });

  it("exibe a política oficial persistida do Interlaje em vez da lista estática", () => {
    const interlajeChampionship: Championship = {
      ...championship,
      code: ChampionshipCode.INTERLAJE,
      name: "Interlaje",
    };

    render(
      <AdminSports
        sports={[
          {
            id: "sport-basket",
            name: "Basquetebol",
            default_match_duration_minutes: 35,
            created_at: championship.created_at,
          },
          {
            id: "sport-swimming",
            name: "Natação",
            default_match_duration_minutes: 35,
            created_at: championship.created_at,
          },
        ]}
        championshipSports={[
          {
            ...championshipSports[0],
            championship_id: interlajeChampionship.id,
            sport_id: "sport-basket",
            supports_cards: false,
            classification_policy: {
              criteria: [
                "POINTS",
                "POINTS_AVERAGE",
                "HEAD_TO_HEAD_EXACTLY_TWO",
                "POINT_DIFF",
                "POINTS_FOR",
                "POINTS_AGAINST_ASC",
                "EXPULSIONS_ASC",
                "MANUAL_DRAW",
              ],
            },
          },
          {
            ...championshipSports[0],
            id: "championship-sport-swimming",
            championship_id: interlajeChampionship.id,
            sport_id: "sport-swimming",
            supports_cards: false,
            classification_policy: {
              event_ranking: ["LOWEST_TIME"],
              event_tie_break: ["SWIM_OFF_50M_SAME_CATEGORY"],
              overall_ranking: ["POINTS", "FIRST_PLACES_TO_TWENTIETH_PLACES"],
              relay_multiplier: 2,
            },
          },
        ]}
        selectedChampionship={interlajeChampionship}
      />,
    );

    expect(screen.getAllByText("Critérios oficiais de classificação e desempate")).toHaveLength(6);
    expect(screen.getByText(/Pontos average/)).toBeInTheDocument();
    expect(screen.getByText(/Menor número de expulsões por jogo/)).toBeInTheDocument();
    expect(screen.getAllByText("Classificação por prova (ordem de prioridade)")).toHaveLength(1);
    expect(screen.getByText(/Swim-off de 50 m na mesma categoria/)).toBeInTheDocument();
    expect(
      screen.getByText(/Revezamento vale 2× os pontos das provas individuais/),
    ).toBeInTheDocument();
  });

  it("renderiza as modalidades oficiais do Interlaje já vinculadas sem mensagem de estado morto", () => {
    const interlajeChampionship: Championship = {
      ...championship,
      code: ChampionshipCode.INTERLAJE,
      name: "Interlaje",
    };

    const interlajeSports: Sport[] = [
      {
        id: "sport-basket",
        name: "Basquetebol",
        default_match_duration_minutes: 35,
        created_at: championship.created_at,
      },
      {
        id: "sport-futsal",
        name: "Futsal",
        default_match_duration_minutes: 35,
        created_at: championship.created_at,
      },
      {
        id: "sport-hand",
        name: "Handebol",
        default_match_duration_minutes: 35,
        created_at: championship.created_at,
      },
      {
        id: "sport-volley",
        name: "Voleibol",
        default_match_duration_minutes: 35,
        created_at: championship.created_at,
      },
      {
        id: "sport-athletics",
        name: "Atletismo",
        default_match_duration_minutes: 35,
        created_at: championship.created_at,
      },
      {
        id: "sport-swimming",
        name: "Natação",
        default_match_duration_minutes: 35,
        created_at: championship.created_at,
      },
    ];

    const interlajeChampionshipSports: ChampionshipSport[] = interlajeSports.map((sport) => ({
      ...championshipSports[0],
      id: `championship-${sport.id}`,
      championship_id: interlajeChampionship.id,
      sport_id: sport.id,
      tie_breaker_rule:
        sport.name == "Futsal"
          ? ChampionshipSportTieBreakerRule.FUTEBOL_SOCIETY
          : sport.name == "Voleibol"
            ? ChampionshipSportTieBreakerRule.POINTS_AVERAGE
            : ChampionshipSportTieBreakerRule.STANDARD,
      supports_cards: ["Futsal", "Handebol", "Voleibol"].includes(sport.name),
      result_rule:
        sport.name == "Voleibol"
          ? ChampionshipSportResultRule.SETS
          : ChampionshipSportResultRule.POINTS,
      points_win: ["Atletismo", "Natação"].includes(sport.name) ? 24 : 3,
      points_draw: ["Voleibol", "Atletismo", "Natação"].includes(sport.name) ? 0 : 1,
      supports_individual_awards: false,
      awards_include_knockout_phase: false,
    }));

    render(
      <AdminSports
        sports={interlajeSports}
        championshipSports={interlajeChampionshipSports}
        selectedChampionship={interlajeChampionship}
      />,
    );

    expect(screen.getByText("Basquetebol")).toBeInTheDocument();
    expect(screen.getByText("Futsal")).toBeInTheDocument();
    expect(screen.getByText("Handebol")).toBeInTheDocument();
    expect(screen.getByText("Voleibol")).toBeInTheDocument();
    expect(screen.getByText("Pontuação por resultado")).toBeInTheDocument();
    expect(screen.getByText("Vitória 2 × 0")).toBeInTheDocument();
    expect(screen.getByText("3 pontos")).toBeInTheDocument();
    expect(screen.getByText("Derrota 1 × 2")).toBeInTheDocument();
    expect(screen.getByText("1 ponto")).toBeInTheDocument();
    expect(screen.getByText("Atletismo")).toBeInTheDocument();
    expect(screen.getByText("Natação")).toBeInTheDocument();
    expect(
      screen.queryByText("Modalidade oficial ainda não cadastrada na plataforma."),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        "Disponível na plataforma, mas ainda não vinculada ao campeonato selecionado.",
      ),
    ).not.toBeInTheDocument();
  });

  it("desabilita novamente o botão de salvar W.O. após persistir a configuração", async () => {
    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    expect(
      screen.queryByRole("spinbutton", {
        name: "Sets concedidos ao vencedor no W.O.",
      }),
    ).not.toBeInTheDocument();

    const walkoverInput = screen.getByDisplayValue("3");
    fireEvent.change(walkoverInput, {
      target: { value: "4" },
    });

    const saveButtons = screen.getAllByRole("button", { name: "Salvar" });
    const walkoverSaveButton = saveButtons[1]!;

    expect(walkoverSaveButton).toBeEnabled();

    fireEvent.click(walkoverSaveButton);

    expect(screen.getByText("Atualizar W.O.s já encerrados?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar sem atualizar jogos" }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith("save_championship_sport_walkover_configuration", {
        _championship_sport_id: "championship-sport-1",
        _season_year: 2026,
        _update_finished_walkovers: false,
        _walkover_winner_points: 4,
        _walkover_winner_set_count: null,
      });
    });

    await waitFor(() => {
      expect(walkoverSaveButton).toBeDisabled();
    });
  });

  it("rejeita zero pontos de W.O. sem abrir a confirmação nem persistir", () => {
    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("3"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar" })[1]!);

    expect(screen.queryByText("Atualizar W.O.s já encerrados?")).not.toBeInTheDocument();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("reverte o horário estimado quando a atualização falha", async () => {
    const updateQuery = {
      eq: vi.fn().mockResolvedValue({ error: new Error("Falha temporária") }),
    };
    championshipSportsUpdateMock.mockReturnValueOnce(updateQuery);

    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    const estimatedStartTimeOptions = within(
      screen.getByText("Horário estimado nos cards").closest(".app-card-muted")!,
    );

    fireEvent.click(estimatedStartTimeOptions.getByRole("radio", { name: "Não" }));

    await waitFor(() => {
      expect(updateQuery.eq).toHaveBeenCalledWith("id", "championship-sport-1");
      expect(estimatedStartTimeOptions.getByRole("radio", { name: "Sim" })).toBeChecked();
    });
  });

  it("salva o horário estimado dos cards pela API AWS e atualiza as modalidades", async () => {
    isAwsBackendEnabledMock.mockReturnValue(true);
    const onRefetchSports = vi.fn().mockResolvedValue(undefined);

    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
        onRefetchSports={onRefetchSports}
      />,
    );

    const estimatedStartTimeOptions = within(
      screen.getByText("Horário estimado nos cards").closest(".app-card-muted")!,
    );
    fireEvent.click(estimatedStartTimeOptions.getByRole("radio", { name: "Não" }));

    await waitFor(() => {
      expect(updateAwsEstimatedStartTimeOnCardsMock).toHaveBeenCalledWith(
        "championship-sport-1",
        false,
      );
      expect(onRefetchSports).toHaveBeenCalledTimes(1);
    });

    expect(championshipSportsUpdateMock).not.toHaveBeenCalled();
  });

  it("persiste as opções de premiação da modalidade", async () => {
    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    fireEvent.click(screen.getByRole("radio", { name: "Desabilitado" }));

    await waitFor(() => {
      expect(championshipSportsUpdateMock).toHaveBeenNthCalledWith(1, {
        supports_individual_awards: false,
      });
    });

    fireEvent.click(screen.getByRole("radio", { name: "Somente fase de grupos" }));

    await waitFor(() => {
      expect(championshipSportsUpdateMock).toHaveBeenNthCalledWith(2, {
        awards_include_knockout_phase: false,
      });
    });
  });

  it("preserva as opções de premiação e duração quando a atualização falha", async () => {
    championshipSportsUpdateMock
      .mockReturnValueOnce({
        eq: vi.fn().mockResolvedValue({ error: new Error("Falha nas premiações") }),
      })
      .mockReturnValueOnce({
        eq: vi.fn().mockResolvedValue({ error: new Error("Falha nos critérios") }),
      });
    sportsUpdateMock.mockReturnValueOnce({
      eq: vi.fn().mockResolvedValue({ error: new Error("Falha na duração") }),
    });

    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    fireEvent.click(screen.getByRole("radio", { name: "Desabilitado" }));
    await waitFor(() => expect(championshipSportsUpdateMock).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("radio", { name: "Somente fase de grupos" }));
    await waitFor(() => expect(championshipSportsUpdateMock).toHaveBeenCalledTimes(2));

    fireEvent.change(screen.getByDisplayValue("40"), { target: { value: "45" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar" })[0]!);

    await waitFor(() => {
      expect(sportsUpdateMock).toHaveBeenCalledWith({ default_match_duration_minutes: 45 });
    });
  });

  it("mantém a configuração de W.O. ao falhar a persistência", async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: new Error("Falha temporária") });

    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("3"), {
      target: { value: "4" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar" })[1]!);
    fireEvent.click(screen.getByRole("button", { name: "Salvar sem atualizar jogos" }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith(
        "save_championship_sport_walkover_configuration",
        expect.objectContaining({ _walkover_winner_points: 4 }),
      );
    });
    expect(screen.getByDisplayValue("4")).toBeInTheDocument();
  });

  it("configura pontos e sets concedidos para W.O. em modalidades por sets", async () => {
    const interlajeChampionship: Championship = {
      ...championship,
      code: ChampionshipCode.INTERLAJE,
      name: "Interlaje",
    };
    const volleyballSport: Sport = {
      id: "sport-volleyball",
      name: "Voleibol",
      default_match_duration_minutes: 35,
      created_at: championship.created_at,
    };
    const volleyballChampionshipSport: ChampionshipSport = {
      ...championshipSports[0],
      id: "championship-sport-volleyball",
      championship_id: interlajeChampionship.id,
      sport_id: volleyballSport.id,
      result_rule: ChampionshipSportResultRule.SETS,
      walkover_winner_points: 21,
      walkover_winner_set_count: 1,
    };

    render(
      <AdminSports
        sports={[volleyballSport]}
        championshipSports={[volleyballChampionshipSport]}
        selectedChampionship={interlajeChampionship}
      />,
    );

    expect(screen.getByText("Pontos por set no W.O.")).toBeInTheDocument();
    const setCountInput = screen.getByRole("spinbutton", {
      name: "Sets concedidos ao vencedor no W.O.",
    });
    expect(setCountInput).toHaveValue(1);

    fireEvent.change(setCountInput, { target: { value: "2" } });
    const walkoverSaveButton = screen
      .getAllByRole("button", { name: "Salvar" })
      .find((button) => !button.hasAttribute("disabled"));
    expect(walkoverSaveButton).toBeDefined();
    fireEvent.click(walkoverSaveButton!);

    fireEvent.click(screen.getByRole("button", { name: "Salvar e atualizar jogos" }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith("save_championship_sport_walkover_configuration", {
        _championship_sport_id: "championship-sport-volleyball",
        _season_year: 2026,
        _update_finished_walkovers: true,
        _walkover_winner_points: 21,
        _walkover_winner_set_count: 2,
      });
    });
  });

  it("salva a pontuação máxima de W.O. pela API AWS sem chamar o Supabase", async () => {
    isAwsBackendEnabledMock.mockReturnValue(true);
    updateAwsWalkoverConfigurationMock.mockResolvedValueOnce({
      data: { updated_matches_count: 2 },
      error: null,
    });

    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    fireEvent.change(screen.getByRole("spinbutton", { name: "Pontuação máxima (W.O.)" }), {
      target: { value: "4" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar" })[1]!);
    fireEvent.click(screen.getByRole("button", { name: "Salvar sem atualizar jogos" }));

    await waitFor(() => {
      expect(updateAwsWalkoverConfigurationMock).toHaveBeenCalledWith({
        championshipSportId: "championship-sport-1",
        seasonYear: 2026,
        walkoverWinnerPoints: 4,
        walkoverWinnerSetCount: null,
        updateFinishedWalkovers: false,
      });
    });

    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("mantém a duração salva visível e refaz as modalidades após salvar", async () => {
    const onRefetchSports = vi.fn().mockResolvedValue(undefined);
    const onRefetchMatches = vi.fn().mockResolvedValue(undefined);

    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
        onRefetchSports={onRefetchSports}
        onRefetchMatches={onRefetchMatches}
      />,
    );

    const durationInput = screen.getByDisplayValue("40");
    fireEvent.change(durationInput, {
      target: { value: "45" },
    });

    const saveButtons = screen.getAllByRole("button", { name: "Salvar" });
    const durationSaveButton = saveButtons[0]!;

    fireEvent.click(durationSaveButton);

    await waitFor(() => {
      expect(sportsUpdateMock).toHaveBeenCalledWith({
        default_match_duration_minutes: 45,
      });
    });

    await waitFor(() => {
      expect(onRefetchSports).toHaveBeenCalledTimes(1);
      expect(onRefetchMatches).toHaveBeenCalledWith({ showFetching: true });
    });

    expect(screen.getByDisplayValue("45")).toBeInTheDocument();

    await waitFor(() => {
      expect(durationSaveButton).toBeDisabled();
    });
  });

  it("salva a duração pela API AWS e redistribui a agenda da edição", async () => {
    isAwsBackendEnabledMock.mockReturnValue(true);
    const onRefetchSports = vi.fn().mockResolvedValue(undefined);
    const onRefetchMatches = vi.fn().mockResolvedValue(undefined);

    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
        bracketEditionId="edition-1"
        onRefetchSports={onRefetchSports}
        onRefetchMatches={onRefetchMatches}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("40"), { target: { value: "45" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar" })[0]!);

    await waitFor(() => {
      expect(updateAwsSportDefaultMatchDurationMock).toHaveBeenCalledWith("sport-1", 45);
      expect(updateBracketLocationSportPrioritiesMock).toHaveBeenCalledWith("edition-1", []);
      expect(onRefetchSports).toHaveBeenCalledTimes(1);
      expect(onRefetchMatches).toHaveBeenCalledWith({ showFetching: true });
    });

    expect(sportsUpdateMock).not.toHaveBeenCalled();
  });

  it("atualiza as listas mesmo quando falha a redistribuição após salvar a duração", async () => {
    isAwsBackendEnabledMock.mockReturnValue(true);
    updateBracketLocationSportPrioritiesMock.mockResolvedValue({
      error: new Error("Falha ao redistribuir a agenda."),
    });
    const onRefetchSports = vi.fn().mockResolvedValue(undefined);
    const onRefetchMatches = vi.fn().mockResolvedValue(undefined);

    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
        bracketEditionId="edition-1"
        onRefetchSports={onRefetchSports}
        onRefetchMatches={onRefetchMatches}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("40"), { target: { value: "45" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar" })[0]!);

    await waitFor(() => {
      expect(onRefetchSports).toHaveBeenCalledTimes(1);
      expect(onRefetchMatches).toHaveBeenCalledWith({ showFetching: true });
    });
  });

  it("não salva duração fracionada", async () => {
    render(
      <AdminSports
        sports={sports}
        championshipSports={championshipSports}
        selectedChampionship={championship}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("40"), { target: { value: "45.5" } });

    const durationSaveButton = screen.getAllByRole("button", { name: "Salvar" })[0]!;
    expect(durationSaveButton).toBeDisabled();
    fireEvent.click(durationSaveButton);

    expect(sportsUpdateMock).not.toHaveBeenCalled();
    expect(updateAwsSportDefaultMatchDurationMock).not.toHaveBeenCalled();
  });
});
