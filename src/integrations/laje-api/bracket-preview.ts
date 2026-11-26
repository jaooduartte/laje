// Arquivo responsável por solicitar a criação e gerenciamento de jobs de prévia de chaveamento no backend AWS, incluindo a criação de jobs, consulta de status e detalhes, cancelamento e criação de chaveamentos a partir de jobs de prévia. As funções utilizam a API dedicada do LAJE para interagir com o backend AWS, garantindo que os tokens de acesso sejam incluídos nas requisições quando disponíveis.
import type {
  ChampionshipBracketPreviewDay,
  ChampionshipBracketPreviewJob,
  ChampionshipBracketSetupFormValues,
} from "@/domain/championship-brackets/championshipBracket.types";
import { lajeApiRequest } from "./client";

interface DataResponse<T> {
  data: T;
}

// PRINCIPAL REGRA: Onde solicita a geração de um job de preview de bracket no backend AWS, retornando os detalhes do job criado.
export async function startAwsBracketPreviewJob(
  championshipId: string,
  payload: ChampionshipBracketSetupFormValues,
): Promise<ChampionshipBracketPreviewJob> {
  const response = await lajeApiRequest<DataResponse<ChampionshipBracketPreviewJob>>(
    `/championships/${championshipId}/bracket/preview-jobs`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return response.data;
}

export async function getAwsBracketPreviewJob(
  jobId: string,
): Promise<ChampionshipBracketPreviewJob> {
  const response = await lajeApiRequest<DataResponse<ChampionshipBracketPreviewJob>>(
    `/bracket-preview-jobs/${jobId}`,
  );
  return response.data;
}

export async function getAwsBracketPreviewJobDay(
  jobId: string,
  date: string,
): Promise<ChampionshipBracketPreviewDay | null> {
  const response = await lajeApiRequest<DataResponse<ChampionshipBracketPreviewDay | null>>(
    `/bracket-preview-jobs/${jobId}/days/${date}`,
  );
  return response.data;
}

export async function createAwsBracketFromPreviewJob(
  championshipId: string,
  jobId: string,
  payload: ChampionshipBracketSetupFormValues,
  showEstimatedStartTimeOnCardsBySportId: Record<string, boolean> = {},
): Promise<string> {
  const response = await lajeApiRequest<DataResponse<{ editionId: string }>>(
    `/championships/${championshipId}/bracket/preview-jobs/${jobId}/create`,
    {
      method: "POST",
      body: JSON.stringify({ payload, showEstimatedStartTimeOnCardsBySportId }),
    },
  );
  return response.data.editionId;
}

export async function cancelAwsBracketPreviewJob(
  jobId: string,
): Promise<ChampionshipBracketPreviewJob> {
  const response = await lajeApiRequest<DataResponse<ChampionshipBracketPreviewJob>>(
    `/bracket-preview-jobs/${jobId}/cancel`,
    { method: "POST" },
  );
  return response.data;
}
