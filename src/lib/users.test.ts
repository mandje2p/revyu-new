import { describe, expect, it, vi } from "vitest";
import {
  buildUsersWithGains,
  deletePlayerForCurrentOrg,
  filterUsersWithGains,
  loadUsersWithGains,
  usersToCsv,
  type PlayerRow,
  type PrizeRow,
  type SpinRow,
  type UserWithGains,
  type WinRow,
} from "./users";

const createAwaitableQuery = <T,>(result: T) => {
  const chain: {
    eq: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    maybeSingle: ReturnType<typeof vi.fn>;
    then: Promise<T>["then"];
    catch: Promise<T>["catch"];
    finally: Promise<T>["finally"];
  } = {
    eq: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    maybeSingle: vi.fn(async () => result),
    then: Promise.resolve(result).then.bind(Promise.resolve(result)),
    catch: Promise.resolve(result).catch.bind(Promise.resolve(result)),
    finally: Promise.resolve(result).finally.bind(Promise.resolve(result)),
  };

  return {
    select: vi.fn(() => chain),
    chain,
  };
};

const createAwaitableDeleteQuery = <T,>(result: T) => {
  const chain: {
    eq: ReturnType<typeof vi.fn>;
    then: Promise<T>["then"];
    catch: Promise<T>["catch"];
    finally: Promise<T>["finally"];
  } = {
    eq: vi.fn(() => chain),
    then: Promise.resolve(result).then.bind(Promise.resolve(result)),
    catch: Promise.resolve(result).catch.bind(Promise.resolve(result)),
    finally: Promise.resolve(result).finally.bind(Promise.resolve(result)),
  };

  return {
    delete: vi.fn(() => chain),
    chain,
  };
};

const samplePlayers: PlayerRow[] = [
  {
    id: "player-1",
    display_name: "Marie Dupont",
    email: "marie@example.com",
    external_id: "ext-1",
    created_at: "2026-06-15T10:00:00.000Z",
  },
  {
    id: "player-2",
    email: null,
    phone: "0612345678",
    external_id: "ext-2",
    created_at: "2026-06-14T10:00:00.000Z",
  },
];

const samplePlayersFallbackSchema: PlayerRow[] = [
  {
    id: "player-1",
    display_name: "Marie",
    full_name: "Marie Dupont",
    email: "marie@example.com",
    phone: "+33600000001",
    created_at: "2026-06-15T10:00:00.000Z",
  },
];

const sampleSpins: SpinRow[] = [
  { id: "spin-1", player_id: "player-1", metadata: { prize_label: "Dessert offert" } },
  { id: "spin-2", player_id: "player-1", metadata: { prize_label: "Café offert" } },
];

const sampleWins: WinRow[] = [
  {
    id: "win-1",
    spin_id: "spin-1",
    prize_id: "prize-1",
    status: "won",
    created_at: "2026-06-16T12:00:00.000Z",
    redeemed_at: null,
  },
  {
    id: "win-2",
    spin_id: "spin-2",
    prize_id: "prize-2",
    status: "redeemed",
    created_at: "2026-06-17T12:00:00.000Z",
    redeemed_at: "2026-06-18T09:00:00.000Z",
  },
  {
    id: "win-3",
    spin_id: "spin-missing",
    prize_id: "prize-1",
    status: "won",
    created_at: "2026-06-19T12:00:00.000Z",
    redeemed_at: null,
  },
  {
    id: "win-4",
    spin_id: "spin-1",
    prize_id: "prize-1",
    status: "canceled",
    created_at: "2026-06-20T12:00:00.000Z",
    redeemed_at: null,
  },
];

const samplePrizes: PrizeRow[] = [
  { id: "prize-1", label: "Dessert offert" },
  { id: "prize-2", label: "Café offert" },
];

describe("users helpers", () => {
  it("buildUsersWithGains agrège les gains et applique les fallbacks de nom (cas nominal)", () => {
    const users = buildUsersWithGains(samplePlayers, sampleSpins, sampleWins, samplePrizes);

    expect(users).toHaveLength(2);
    expect(users[0]).toMatchObject({
      id: "player-1",
      displayName: "Marie Dupont",
      totalGains: 2,
      redeemedGains: 1,
      lastGainLabel: "Café offert",
      lastGainRedeemed: true,
      lastGainRedeemedAt: "2026-06-18T09:00:00.000Z",
    });
    expect(users[1]).toMatchObject({
      id: "player-2",
      displayName: "0612345678",
      totalGains: 0,
      redeemedGains: 0,
      lastGainLabel: "Aucun gain",
      lastGainRedeemed: false,
      lastGainRedeemedAt: null,
    });
  });

  it("buildUsersWithGains écarte les parties abandonnées sans aucune coordonnée", () => {
    const anonymous: PlayerRow = { id: "player-anon", email: null, external_id: "spin_x", created_at: "2026-06-20T10:00:00.000Z" };
    const users = buildUsersWithGains([...samplePlayers, anonymous], sampleSpins, sampleWins, samplePrizes);
    expect(users.map((user) => user.id)).toEqual(["player-1", "player-2"]);
  });

  it("filterUsersWithGains combine recherche et filtres métiers (cas nominal + erreur)", () => {
    const users: UserWithGains[] = buildUsersWithGains(samplePlayers, sampleSpins, sampleWins, samplePrizes);

    expect(filterUsersWithGains(users, "café", "withGains")).toHaveLength(1);
    expect(filterUsersWithGains(users, "", "redeemed")).toHaveLength(1);
    expect(filterUsersWithGains(users, "introuvable", "all")).toHaveLength(0);
    expect(filterUsersWithGains(users, "", "withoutGains")[0]?.id).toBe("player-2");
  });

  it("filterUsersWithGains applique un filtre joinedAt optionnel (période)", () => {
    const users: UserWithGains[] = buildUsersWithGains(samplePlayers, sampleSpins, sampleWins, samplePrizes);

    const june15Only = filterUsersWithGains(users, "", "all", {
      start: new Date("2026-06-15T00:00:00.000Z"),
      endExclusive: new Date("2026-06-16T00:00:00.000Z"),
    });

    expect(june15Only).toHaveLength(1);
    expect(june15Only[0]?.id).toBe("player-1");
  });

  it("buildUsersWithGains utilise le prize_label du spin quand le prize_id est absent", () => {
    const users = buildUsersWithGains(
      samplePlayers,
      [{ id: "spin-3", player_id: "player-1", metadata: { prize_label: "Burger offert" } }],
      [
        {
          id: "win-fallback",
          spin_id: "spin-3",
          prize_id: null,
          status: "won",
          created_at: "2026-06-18T12:00:00.000Z",
          redeemed_at: null,
        },
      ],
      samplePrizes,
    );

    expect(users[0]?.lastGainLabel).toBe("Burger offert");
  });

  it("usersToCsv génère un CSV avec en-têtes et échappement (cas nominal)", () => {
    const users: UserWithGains[] = [
      {
        id: "player-1",
        displayName: 'Marie "Dupont"',
        email: "marie@example.com",
        phone: null,
        joinedAt: "2026-06-15T10:00:00.000Z",
        totalGains: 2,
        redeemedGains: 1,
        lastGainLabel: "Café, offert",
        lastGainAt: "2026-06-17T12:00:00.000Z",
        lastGainRedeemed: true,
        lastGainRedeemedAt: "2026-06-18T09:00:00.000Z",
      },
    ];

    const csv = usersToCsv(users);
    const lines = csv.split("\r\n");
    expect(lines[0]).toContain('"id"');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Marie ""Dupont"""');
    expect(lines[1]).toContain('"Café, offert"');
  });

  it("loadUsersWithGains charge les données Supabase et les transforme (cas nominal)", async () => {
    const responses = {
      memberships: createAwaitableQuery({ data: { org_id: "org-1" }, error: null }),
      players: createAwaitableQuery({ data: samplePlayers, error: null }),
      spins: createAwaitableQuery({ data: sampleSpins, error: null }),
      wins: createAwaitableQuery({ data: sampleWins, error: null }),
      prizes: createAwaitableQuery({ data: samplePrizes, error: null }),
    };

    const client = {
      from: vi.fn((table: keyof typeof responses) => responses[table]),
    } as any;

    const users = await loadUsersWithGains(client, "user-1");

    expect(client.from).toHaveBeenCalledWith("memberships");
    expect(client.from).toHaveBeenCalledWith("players");
    expect(users[0]).toMatchObject({
      id: "player-1",
      totalGains: 2,
      redeemedGains: 1,
    });
  });

  it("loadUsersWithGains lit directement le schéma enrichi avec phone/full_name quand il existe", async () => {
    const responses = {
      memberships: createAwaitableQuery({ data: { org_id: "org-1" }, error: null }),
      players: createAwaitableQuery({ data: samplePlayersFallbackSchema, error: null }),
      spins: createAwaitableQuery({ data: sampleSpins, error: null }),
      wins: createAwaitableQuery({ data: sampleWins, error: null }),
      prizes: createAwaitableQuery({ data: samplePrizes, error: null }),
    };

    const client = {
      from: vi.fn((table: keyof typeof responses) => responses[table]),
    } as any;

    const users = await loadUsersWithGains(client, "user-1");
    expect(users).toHaveLength(1);
    expect(users[0]?.displayName).toBe("Marie Dupont");
    expect(users[0]?.phone).toBe("+33600000001");
  });

  it("loadUsersWithGains propage une erreur de lecture Supabase (cas d'erreur)", async () => {
    const responses = {
      memberships: createAwaitableQuery({ data: { org_id: "org-1" }, error: null }),
      players: createAwaitableQuery({ data: null, error: new Error("players failed") }),
      spins: createAwaitableQuery({ data: [], error: null }),
      wins: createAwaitableQuery({ data: [], error: null }),
      prizes: createAwaitableQuery({ data: [], error: null }),
    };

    const client = {
      from: vi.fn((table: keyof typeof responses) => responses[table]),
    } as any;

    await expect(loadUsersWithGains(client, "user-1")).rejects.toThrow("players failed");
  });

  it("loadUsersWithGains retombe sur le schéma minimal si full_name/phone n'existent pas encore", async () => {
    const playersCalls = [
      createAwaitableQuery({
        data: null,
        error: new Error('column players.full_name does not exist'),
      }),
      createAwaitableQuery({ data: samplePlayers, error: null }),
    ];
    let playersCallIndex = 0;

    const responses = {
      memberships: createAwaitableQuery({ data: { org_id: "org-1" }, error: null }),
      spins: createAwaitableQuery({ data: sampleSpins, error: null }),
      wins: createAwaitableQuery({ data: sampleWins, error: null }),
      prizes: createAwaitableQuery({ data: samplePrizes, error: null }),
    };

    const client = {
      from: vi.fn((table: string) => {
        if (table === "players") {
          const query = playersCalls[Math.min(playersCallIndex, playersCalls.length - 1)]!;
          playersCallIndex += 1;
          return query;
        }
        return (responses as any)[table];
      }),
    } as any;

    const users = await loadUsersWithGains(client, "user-1");
    expect(users).toHaveLength(2);
    expect(users[0]?.displayName).toBe("Marie Dupont");
    expect(users[0]?.phone).toBeNull();
  });

  it("loadUsersWithGains retombe sur profiles si aucune membership n'est trouvée (fallback)", async () => {
    const responses = {
      memberships: createAwaitableQuery({ data: null, error: null }),
      profiles: createAwaitableQuery({ data: { default_org_id: "org-1" }, error: null }),
      players: createAwaitableQuery({ data: samplePlayers, error: null }),
      spins: createAwaitableQuery({ data: sampleSpins, error: null }),
      wins: createAwaitableQuery({ data: sampleWins, error: null }),
      prizes: createAwaitableQuery({ data: samplePrizes, error: null }),
    };

    const client = {
      from: vi.fn((table: keyof typeof responses) => responses[table]),
    } as any;

    const users = await loadUsersWithGains(client, "user-1");

    expect(client.from).toHaveBeenCalledWith("profiles");
    expect(users).toHaveLength(2);
  });

  it("loadUsersWithGains privilégie l'org impersonée du super-admin quand elle est présente", async () => {
    window.localStorage.setItem(
      "revyu.superAdminImpersonation.v1",
      JSON.stringify({
        accountId: "user-1",
        accountKind: "saas_user",
        orgId: "org-impersonated",
        gameId: "game-1",
      }),
    );

    const responses = {
      players: createAwaitableQuery({ data: samplePlayers, error: null }),
      spins: createAwaitableQuery({ data: sampleSpins, error: null }),
      wins: createAwaitableQuery({ data: sampleWins, error: null }),
      prizes: createAwaitableQuery({ data: samplePrizes, error: null }),
    };

    const client = {
      from: vi.fn((table: keyof typeof responses) => responses[table]),
    } as any;

    const users = await loadUsersWithGains(client, "user-1");

    expect(users).toHaveLength(2);
    expect(client.from).not.toHaveBeenCalledWith("memberships");
    expect(responses.players.chain.eq).toHaveBeenCalledWith("org_id", "org-impersonated");
  });

  it("deletePlayerForCurrentOrg supprime le joueur dans l'organisation courante (cas nominal)", async () => {
    const memberships = createAwaitableQuery({ data: { org_id: "org-1" }, error: null });
    const playersDelete = createAwaitableDeleteQuery({ error: null });

    const client = {
      from: vi.fn((table: string) => {
        if (table === "memberships") return memberships;
        if (table === "players") return playersDelete;
        throw new Error(`Unexpected table ${table}`);
      }),
    } as any;

    await deletePlayerForCurrentOrg(client, "user-1", "player-1");

    expect(client.from).toHaveBeenCalledWith("memberships");
    expect(client.from).toHaveBeenCalledWith("players");
    expect(playersDelete.delete).toHaveBeenCalledTimes(1);
    expect(playersDelete.chain.eq.mock.calls).toEqual([
      ["org_id", "org-1"],
      ["id", "player-1"],
    ]);
  });

  it("deletePlayerForCurrentOrg propage l'erreur Supabase si la suppression échoue (cas d'erreur)", async () => {
    const memberships = createAwaitableQuery({ data: { org_id: "org-1" }, error: null });
    const playersDelete = createAwaitableDeleteQuery({ error: new Error("delete failed") });

    const client = {
      from: vi.fn((table: string) => {
        if (table === "memberships") return memberships;
        if (table === "players") return playersDelete;
        throw new Error(`Unexpected table ${table}`);
      }),
    } as any;

    await expect(deletePlayerForCurrentOrg(client, "user-1", "player-1")).rejects.toThrow("delete failed");
  });
});
