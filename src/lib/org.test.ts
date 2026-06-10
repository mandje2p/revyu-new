import { describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";
import { ensureDefaultOrgForUser } from "./org";

type MockQueryResult<T> = { data: T | null; error: unknown | null };

const createUser = (overrides?: Partial<User>): User =>
  ({
    id: "user-1",
    email: "alice@example.com",
    user_metadata: {},
    ...overrides,
  }) as unknown as User;

describe("ensureDefaultOrgForUser", () => {
  it("retourne l'org existante si une membership est trouvée (et n'appelle pas la RPC)", async () => {
    const maybeSingle = vi.fn(async (): Promise<MockQueryResult<{ org_id: string }>> => ({
      data: { org_id: "org-existing" },
      error: null,
    }));

    const client = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            limit: vi.fn(() => ({
              maybeSingle,
            })),
          })),
        })),
      })),
      rpc: vi.fn(),
    } as any;

    const orgId = await ensureDefaultOrgForUser(client, createUser());
    expect(orgId).toBe("org-existing");
    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("crée une org via RPC si aucune membership n'existe", async () => {
    const maybeSingle = vi.fn(async (): Promise<MockQueryResult<{ org_id: string }>> => ({
      data: null,
      error: null,
    }));

    const client = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            limit: vi.fn(() => ({
              maybeSingle,
            })),
          })),
        })),
      })),
      rpc: vi.fn(async () => ({ data: "org-created", error: null })),
    } as any;

    const orgId = await ensureDefaultOrgForUser(client, createUser({ user_metadata: { businessName: "Revyu" } }));
    expect(orgId).toBe("org-created");
    expect(client.rpc).toHaveBeenCalledWith("create_org", { p_name: "Revyu" });
  });

  it("retourne null si la RPC échoue", async () => {
    const maybeSingle = vi.fn(async (): Promise<MockQueryResult<{ org_id: string }>> => ({
      data: null,
      error: null,
    }));

    const client = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            limit: vi.fn(() => ({
              maybeSingle,
            })),
          })),
        })),
      })),
      rpc: vi.fn(async () => ({ data: null, error: new Error("boom") })),
    } as any;

    const orgId = await ensureDefaultOrgForUser(client, createUser());
    expect(orgId).toBe(null);
  });
});

