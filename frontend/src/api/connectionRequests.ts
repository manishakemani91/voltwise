import client from "./client";
import type {
  ConnectionRequest,
  ConnectionRequestDetail,
  TableFilters,
} from "../types";

/**
 * Fetch all connection requests, applying any active filter / sort params.
 * Empty string values are stripped so the backend sees clean query params.
 */
export async function fetchConnectionRequests(
  filters: Partial<TableFilters>,
): Promise<ConnectionRequest[]> {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== ""),
  );
  const { data } = await client.get<ConnectionRequest[]>(
    "/api/v1/connection-requests",
    { params },
  );
  return data;
}

/**
 * Fetch full detail for one request, including the status_history timeline.
 */
export async function fetchConnectionRequestDetail(
  id: string,
): Promise<ConnectionRequestDetail> {
  const { data } = await client.get<ConnectionRequestDetail>(
    `/api/v1/connection-requests/${id}`,
  );
  return data;
}

/**
 * Approve or reject a PENDING request.
 * Returns the updated detail (with the new history entry appended).
 */
export async function updateRequestStatus(
  id: string,
  status: "APPROVED" | "REJECTED",
): Promise<ConnectionRequestDetail> {
  const { data } = await client.put<ConnectionRequestDetail>(
    `/api/v1/connection-requests/${id}/status`,
    { status },
  );
  return data;
}

/**
 * Partial-update editable fields on a request (coordinates, type, load).
 * Status changes must go through updateRequestStatus instead.
 */
export async function updateRequestFields(
  id: string,
  payload: Partial<
    Pick<
      ConnectionRequest,
      "latitude" | "longitude" | "connection_type" | "requested_load_kw"
    >
  >,
): Promise<ConnectionRequest> {
  const { data } = await client.put<ConnectionRequest>(
    `/api/v1/connection-requests/${id}`,
    payload,
  );
  return data;
}
