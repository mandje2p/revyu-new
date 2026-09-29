import type { AuthUser } from "./dbClient";
import { describe, expect, it } from "vitest";

import { hasPasswordProvider, listSocialProviders } from "./authProviders";

function buildUser(identities: Array<{ provider: string }> | undefined): AuthUser {
  return {
    id: "user-1",
    identities: identities as unknown as AuthUser["identities"],
  } as unknown as AuthUser;
}

describe("hasPasswordProvider", () => {
  it("retourne false si l'utilisateur est null", () => {
    expect(hasPasswordProvider(null)).toBe(false);
    expect(hasPasswordProvider(undefined)).toBe(false);
  });

  it("retourne true si une identité 'email' est liée (cas nominal)", () => {
    expect(hasPasswordProvider(buildUser([{ provider: "email" }]))).toBe(true);
  });

  it("retourne false pour un compte inscrit uniquement via Google (cas nominal)", () => {
    expect(hasPasswordProvider(buildUser([{ provider: "google" }]))).toBe(false);
  });

  it("retourne false si identities est vide ou absent", () => {
    expect(hasPasswordProvider(buildUser([]))).toBe(false);
    expect(hasPasswordProvider({ id: "u", identities: undefined } as unknown as AuthUser)).toBe(false);
  });

  it("retourne true si l'utilisateur a lié Google ET email/password", () => {
    expect(hasPasswordProvider(buildUser([{ provider: "google" }, { provider: "email" }]))).toBe(true);
  });
});

describe("listSocialProviders", () => {
  it("retourne la liste des providers OAuth/SSO distincts", () => {
    expect(
      listSocialProviders(
        buildUser([{ provider: "google" }, { provider: "apple" }, { provider: "email" }, { provider: "google" }]),
      ),
    ).toEqual(["google", "apple"]);
  });

  it("retourne un tableau vide pour un compte email-only", () => {
    expect(listSocialProviders(buildUser([{ provider: "email" }]))).toEqual([]);
  });

  it("retourne un tableau vide si l'utilisateur est null", () => {
    expect(listSocialProviders(null)).toEqual([]);
  });
});
