import type { TeamDivision } from "@/lib/enums";
import type { Team } from "@/lib/types";
import { lajeApiRequest } from "./client";

interface TeamResponse {
  data: {
    id: string;
    name: string;
    city: string;
    division: TeamDivision | null;
    isActive: boolean;
    createdAt: string;
  };
}

export interface AwsTeamWriteInput {
  name: string;
  city: string;
  division: TeamDivision | null;
}

function toTeam(team: TeamResponse["data"]): Team {
  return {
    id: team.id,
    name: team.name,
    city: team.city,
    division: team.division,
    is_active: team.isActive,
    created_at: team.createdAt,
  };
}

export async function createAwsTeam(input: AwsTeamWriteInput): Promise<Team> {
  const response = await lajeApiRequest<TeamResponse>("/teams", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return toTeam(response.data);
}

export async function updateAwsTeam(
  teamId: string,
  input: AwsTeamWriteInput,
): Promise<Team> {
  const response = await lajeApiRequest<TeamResponse>(`/teams/${teamId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });

  return toTeam(response.data);
}

export async function updateAwsTeamActiveStatus(
  teamId: string,
  isActive: boolean,
): Promise<Team> {
  const response = await lajeApiRequest<TeamResponse>(`/teams/${teamId}/active`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });

  return toTeam(response.data);
}
