import client from "./client";
import type { GridArea } from "../types";

/** Fetch all grid areas ordered by name. */
export async function fetchGridAreas(): Promise<GridArea[]> {
  const { data } = await client.get<GridArea[]>("/api/v1/grid-areas");
  return data;
}
