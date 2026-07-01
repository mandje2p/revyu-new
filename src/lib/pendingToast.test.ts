import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { consumePendingToast, setPendingToast } from "./pendingToast";
import { REVUY_PENDING_TOAST_KEY } from "./routes";

describe("pendingToast", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("consumePendingToast retourne null quand rien n'est stocké", () => {
    expect(consumePendingToast()).toBeNull();
  });

  it("set + consume : retourne le toast stocké puis le supprime (one-shot)", () => {
    setPendingToast({ tone: "success", message: "E-mail confirmé." });

    expect(sessionStorage.getItem(REVUY_PENDING_TOAST_KEY)).not.toBeNull();
    expect(consumePendingToast()).toEqual({ tone: "success", message: "E-mail confirmé." });
    expect(sessionStorage.getItem(REVUY_PENDING_TOAST_KEY)).toBeNull();
  });

  it("rejette les payloads invalides (mauvais tone, message vide, JSON cassé)", () => {
    sessionStorage.setItem(REVUY_PENDING_TOAST_KEY, JSON.stringify({ tone: "warning", message: "x" }));
    expect(consumePendingToast()).toBeNull();
    expect(sessionStorage.getItem(REVUY_PENDING_TOAST_KEY)).toBeNull();

    sessionStorage.setItem(REVUY_PENDING_TOAST_KEY, JSON.stringify({ tone: "success", message: "" }));
    expect(consumePendingToast()).toBeNull();

    sessionStorage.setItem(REVUY_PENDING_TOAST_KEY, "{not-json");
    expect(consumePendingToast()).toBeNull();
  });
});
