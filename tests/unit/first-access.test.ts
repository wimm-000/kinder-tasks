// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";

import { beginSetup, cancelSetup, getSetup } from "~/services/children/first-access.server";

const mocks = vi.hoisted(() => ({
  handler: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  select: vi.fn(),
}));
vi.mock("~/lib/auth/auth.server", () => ({ auth: { handler: mocks.handler } }));
vi.mock("~/lib/db/client.server", () => ({
  db: { update: mocks.update, delete: mocks.remove, select: mocks.select },
}));
vi.mock("~/lib/env.server", () => ({
  getServerEnv: () => ({
    APP_URL: "https://example.test",
    NODE_ENV: "production",
    BETTER_AUTH_SECRET: "unit-test-only-setup-cookie-secret",
  }),
}));

function request(cookie = "") {
  return new Request("https://example.test/kids", {
    headers: { cookie, "x-nf-client-connection-ip": "192.0.2.1" },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.handler.mockResolvedValue(
    Response.json(
      { token: "adult-token" },
      { headers: { "Set-Cookie": "adult-session=sensitive" } },
    ),
  );
  mocks.update.mockReturnValue({
    set: () => ({ where: () => ({ returning: async () => [{ id: "temporary-id" }] }) }),
  });
});

it("keeps the adult token server-side and issues only a short-lived setup cookie", async () => {
  const cookie = await beginSetup(
    request("unrelated=secret"),
    "adult@example.test",
    "test-password",
  );
  expect(cookie).toMatch(/^kt_child_setup=/);
  expect(cookie).toContain("Max-Age=300");
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("Secure");
  expect(cookie).not.toContain("adult-token");
  expect(cookie).not.toContain("adult-session");
  const call = mocks.handler.mock.calls[0][0] as Request;
  expect(call.headers.get("cookie")).toBeNull();
  expect(call.headers.get("x-nf-client-connection-ip")).toBe("192.0.2.1");
  expect(await call.json()).toMatchObject({ rememberMe: false });
});

it.each([401, 403, 429])("does not start setup after a rejected sign-in (%i)", async (status) => {
  mocks.handler.mockResolvedValue(new Response(null, { status }));
  expect(await beginSetup(request(), "adult@example.test", "wrong")).toBeNull();
  expect(mocks.update).not.toHaveBeenCalled();
});

it("ignores an invalid cookie without looking up any profiles", async () => {
  expect(await getSetup(request("kt_child_setup=invalid"))).toBeNull();
  expect(mocks.select).not.toHaveBeenCalled();
});

it("cancels the temporary session and clears the browser cookie", async () => {
  const cookie = await beginSetup(request(), "adult@example.test", "test-password");
  mocks.remove.mockReturnValue({ where: vi.fn() });
  const cleared = await cancelSetup(request(cookie?.split(";")[0]));
  expect(mocks.remove).toHaveBeenCalledOnce();
  expect(cleared).toContain("Max-Age=0");
});
