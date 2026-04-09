import axios from "axios";
import type { LoginCredentials, TokenResponse } from "../types";

const authClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "",
});

export async function loginRequest(
  credentials: LoginCredentials,
): Promise<TokenResponse> {
  const { data } = await authClient.post<TokenResponse>(
    "/api/v1/auth/login",
    credentials,
  );
  return data;
}
