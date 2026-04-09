// ── Domain types ───────────────────────────────────────────────────────────────
// These mirror the Pydantic schemas defined in the FastAPI backend.

export type ConnectionType = "EV_CHARGER" | "RESIDENTIAL" | "SOLAR";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type SortField = "submitted_at" | "requested_load_kw";
export type SortOrder = "asc" | "desc";

/** Toggle between colouring map pins by request status or connection type. */
export type ColorMetric = "status" | "type";

// ── Auth ──────────────────────────────────────────────────────────────────────

export type UserRole = "admin" | "user";

export interface AuthUser {
  username: string;
  role: UserRole;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  role: UserRole;
  username: string;
}

// ── Grid / Connection domain ──────────────────────────────────────────────────

/** A grid zone with capacity totals. */
export interface GridArea {
  id: string;
  name: string;
  total_capacity_kw: number;
  current_requested_load_kw: number;
}

/** One entry in the immutable status audit trail for a request. */
export interface StatusHistoryEntry {
  id: string;
  old_status: RequestStatus | null; // null on the creation event
  new_status: RequestStatus;
  changed_at: string; // ISO 8601 UTC
  changed_by: string | null;
}

/** Flat connection request — used in list responses. */
export interface ConnectionRequest {
  id: string;
  grid_area_id: string;
  latitude: number;
  longitude: number;
  connection_type: ConnectionType;
  requested_load_kw: number;
  status: RequestStatus;
  submitted_at: string;
  updated_at: string | null;
}

/** Full detail view — extends the flat request with the history timeline. */
export interface ConnectionRequestDetail extends ConnectionRequest {
  status_history: StatusHistoryEntry[];
}

/** Active filter + sort state managed in Dashboard and passed to child components. */
export interface TableFilters {
  status: RequestStatus | "";
  connection_type: ConnectionType | "";
  sort_by: SortField;
  sort_order: SortOrder;
}
