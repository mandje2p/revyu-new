import { describe, expect, it, vi } from "vitest";
import type { AuthUser } from "./dbClient";
import { ensureDefaultOrgForUser, ensureDefaultOrgForUserDetailed } from "./org";

type MockQueryResult<T> = { data: T | null; error: unknown | null };

const createUser = (overrides?: Partial<AuthUser>): AuthUser =>
  ({
    id: "user-1",
    email: "alice@example.com",
    user_metadata: {},
    ...overrides,
  }) as unknown as AuthUser;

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

  it("retourne created=false quand la membership existe déjà", async () => {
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

    await expect(ensureDefaultOrgForUserDetailed(client, createUser())).resolves.toEqual({
      orgId: "org-existing",
      created: false,
    });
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

  it("fallback sur le préfixe de l'email quand aucun nom métier n'est disponible", async () => {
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

    await ensureDefaultOrgForUser(client, createUser({ email: "coffee.shop@example.com" }));
    expect(client.rpc).toHaveBeenCalledWith("create_org", { p_name: "coffee.shop" });
  });

  it("indique created=true lorsque l'org est créée pendant le bootstrap", async () => {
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

    await expect(ensureDefaultOrgForUserDetailed(client, createUser())).resolves.toEqual({
      orgId: "org-created",
      created: true,
    });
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
