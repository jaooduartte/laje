import type { AdminLoginState } from "@/domain/admin-users/adminUser.types";
import {
  AdminPanelPermissionLevel,
  AdminPanelRole,
  AdminUserPasswordStatus,
  ThemeMode,
} from "@/lib/enums";
import { lajeApiRequest, setLajeApiAccessToken } from "./client";

export interface DedicatedAuthPermission {
  scope: string;
  level: AdminPanelPermissionLevel;
}

export interface DedicatedAuthUser {
  id: string;
  name: string;
  loginIdentifier: string;
  email: string | null;
  passwordStatus: AdminUserPasswordStatus;
  themeModePreference: ThemeMode;
  role: AdminPanelRole | null;
  profile: {
    id: string;
    name: string;
  } | null;
  permissions: DedicatedAuthPermission[];
  canAccessAdminPanel: boolean;
}

export interface DedicatedAuthAccountUpdate {
  name?: string;
  loginIdentifier?: string;
  newPassword?: string;
  themeModePreference?: ThemeMode;
}

export interface DedicatedAuthSession {
  accessToken: string;
  tokenType: "Bearer";
  expiresAt: string;
  user: DedicatedAuthUser;
}

interface DataResponse<DataType> {
  data: DataType;
}

interface LoginStateResponse {
  loginIdentifier: string;
  passwordStatus: AdminUserPasswordStatus;
}

export async function getDedicatedCurrentAdminAccount(accessToken: string) {
  const response = await lajeApiRequest<DataResponse<DedicatedAuthUser>>(
    "/auth/me",
    {},
    accessToken,
  );

  return response.data;
}

export async function updateDedicatedCurrentAdminAccount(
  updates: DedicatedAuthAccountUpdate,
  accessToken: string,
) {
  const response = await lajeApiRequest<DataResponse<DedicatedAuthUser>>(
    "/auth/me",
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    },
    accessToken,
  );

  return response.data;
}

function applyDedicatedAccessToken(session: DedicatedAuthSession): DedicatedAuthSession {
  setLajeApiAccessToken(session.accessToken);
  return session;
}

export async function resolveDedicatedLoginState(
  loginIdentifier: string,
): Promise<AdminLoginState> {
  const response = await lajeApiRequest<DataResponse<LoginStateResponse>>("/auth/login-state", {
    method: "POST",
    body: JSON.stringify({ loginIdentifier }),
  });

  return {
    auth_email: "",
    login_identifier: response.data.loginIdentifier,
    password_status: response.data.passwordStatus,
  };
}

export async function createDedicatedSession(
  loginIdentifier: string,
  password: string,
): Promise<DedicatedAuthSession> {
  try {
    const response = await lajeApiRequest<DataResponse<DedicatedAuthSession>>("/auth/sessions", {
      method: "POST",
      body: JSON.stringify({ loginIdentifier, password }),
    });

    return applyDedicatedAccessToken(response.data);
  } catch (error) {
    setLajeApiAccessToken(null);
    throw error;
  }
}

export async function setupDedicatedPassword(
  loginIdentifier: string,
  newPassword: string,
): Promise<DedicatedAuthSession> {
  try {
    const response = await lajeApiRequest<DataResponse<DedicatedAuthSession>>(
      "/auth/password-setup",
      {
        method: "POST",
        body: JSON.stringify({ loginIdentifier, newPassword }),
      },
    );

    return applyDedicatedAccessToken(response.data);
  } catch (error) {
    setLajeApiAccessToken(null);
    throw error;
  }
}

export async function refreshDedicatedSession(): Promise<DedicatedAuthSession> {
  try {
    const response = await lajeApiRequest<DataResponse<DedicatedAuthSession>>(
      "/auth/sessions/refresh",
      {
        method: "POST",
      },
    );

    return applyDedicatedAccessToken(response.data);
  } catch (error) {
    setLajeApiAccessToken(null);
    throw error;
  }
}

export async function deleteDedicatedSession(accessToken: string): Promise<void> {
  try {
    await lajeApiRequest<void>(
      "/auth/sessions/current",
      {
        method: "DELETE",
      },
      accessToken,
    );
  } finally {
    setLajeApiAccessToken(null);
  }
}

export async function changeDedicatedPassword(
  accessToken: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await lajeApiRequest<void>(
    "/auth/password",
    {
      method: "PATCH",
      body: JSON.stringify({ currentPassword, newPassword }),
    },
    accessToken,
  );
}
