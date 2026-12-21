import { describe, expect, it } from "vitest";
import { accountDestination, canManageAccount, cleanSearchTerm, profileSchema } from "@/lib/account-rules";

describe("Signed-in destination", () => {
  it("opens the separate admin dashboard for an administrator", () => {
    expect(accountDestination(true)).toBe("/admin");
  });
  it("keeps clients on their own profile page", () => {
    expect(accountDestination(false)).toBe("/account");
  });
});

describe("Admin account management rules", () => {
  it("lets an admin suspend or remove a client account", () => {
    expect(canManageAccount({ actorId: "a", targetId: "b", targetIsAdmin: false })).toEqual({ allowed: true });
  });
  it("never lets an admin suspend or remove their own account", () => {
    expect(canManageAccount({ actorId: "a", targetId: "a", targetIsAdmin: true }).allowed).toBe(false);
    expect(canManageAccount({ actorId: "a", targetId: "a", targetIsAdmin: false }).allowed).toBe(false);
  });
  it("never lets an admin suspend or remove another admin", () => {
    expect(canManageAccount({ actorId: "a", targetId: "b", targetIsAdmin: true }).allowed).toBe(false);
  });
  it("strips filter syntax from a client search", () => {
    expect(cleanSearchTerm('  anna,status.eq.(x)"%  ')).toBe("annastatus.eq.x");
    expect(cleanSearchTerm("claire@example.com")).toBe("claire@example.com");
  });
});

describe("Client profile details", () => {
  const valid = { full_name: "Claire Beaumont", phone: "+33 1 23 45 67", country: "France", city: "Paris", occupation: "Architect", investment_focus: "Global markets" };
  it("accepts a complete profile", () => {
    expect(profileSchema.safeParse(valid).success).toBe(true);
  });
  it("requires a name and rejects letters in a phone number or an unknown focus", () => {
    expect(profileSchema.safeParse({ ...valid, full_name: " " }).success).toBe(false);
    expect(profileSchema.safeParse({ ...valid, phone: "call me" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...valid, investment_focus: "Guaranteed returns" }).success).toBe(false);
  });
});
