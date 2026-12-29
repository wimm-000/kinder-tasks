import { and, eq, exists, gt } from "drizzle-orm";
import { createCookie } from "react-router";
import { z } from "zod";

import { auth } from "~/lib/auth/auth.server";
import { db } from "~/lib/db/client.server";
import {
  childProfiles,
  childCredentials,
  families,
  familyMembers,
  session,
  user,
  userProfiles,
} from "~/lib/db/schema";
import { getServerEnv } from "~/lib/env.server";

const lifetime = 300;
const env = getServerEnv();
const setupCookie = createCookie("kt_child_setup", {
  path: "/",
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  secrets: [env.BETTER_AUTH_SECRET],
  maxAge: lifetime,
});

export function clearSetup() {
  return setupCookie.serialize("", { maxAge: 0 });
}

async function setupId(request: Request) {
  const value = await setupCookie.parse(request.headers.get("cookie"));
  return typeof value === "string" && value.startsWith("child-setup:")
    ? value.slice("child-setup:".length)
    : null;
}

export async function cancelSetup(request: Request) {
  const id = await setupId(request);
  if (id) await db.delete(session).where(eq(session.id, id));
  return clearSetup();
}

export async function beginSetup(request: Request, email: string, password: string) {
  // Use the normal sign-in endpoint, including verification and rate limits.
  // Never send its session token or Set-Cookie headers to the child browser.
  const headers = new Headers({
    "content-type": "application/json",
    origin: new URL(env.APP_URL).origin,
  });
  const ip = request.headers.get("x-nf-client-connection-ip");
  if (ip) headers.set("x-nf-client-connection-ip", ip);
  const response = await auth.handler(
    new Request(new URL("/api/auth/sign-in/email", env.APP_URL), {
      method: "POST",
      headers,
      body: JSON.stringify({ email, password, rememberMe: false }),
    }),
  );
  if (!response.ok) return null;
  const { token } = z.object({ token: z.string().min(1) }).parse(await response.json());
  const [setup] = await db
    .update(session)
    .set({ expiresAt: new Date(Date.now() + lifetime * 1000) })
    .where(eq(session.token, token))
    .returning({ id: session.id });
  return setup ? setupCookie.serialize(`child-setup:${setup.id}`) : null;
}

export async function getSetup(request: Request) {
  const id = await setupId(request);
  if (!id) return null;
  const [parent] = await db
    .select({ userId: session.userId })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .innerJoin(userProfiles, eq(userProfiles.userId, user.id))
    .where(
      and(
        eq(session.id, id),
        gt(session.expiresAt, new Date()),
        eq(user.emailVerified, true),
        eq(userProfiles.status, "active"),
      ),
    )
    .limit(1);
  if (!parent) return null;
  const profiles = await db
    .select({
      id: childProfiles.id,
      alias: childProfiles.alias,
      avatarKey: childProfiles.avatarKey,
      profileColor: childProfiles.profileColor,
      familyId: families.id,
      familyName: families.name,
    })
    .from(familyMembers)
    .innerJoin(families, eq(familyMembers.familyId, families.id))
    .innerJoin(childProfiles, eq(childProfiles.familyId, families.id))
    .where(
      and(
        eq(familyMembers.userId, parent.userId),
        eq(familyMembers.role, "parent"),
        eq(familyMembers.status, "active"),
        eq(families.status, "active"),
        eq(childProfiles.status, "active"),
      ),
    )
    .orderBy(families.name, childProfiles.alias);
  return { sessionId: id, userId: parent.userId, profiles };
}

// Recheck family access and the verified PIN version inside the handoff transaction.
export async function consumeSetup(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  setup: { sessionId: string; userId: string },
  familyId: string,
  childId: string,
  pinHash: string,
) {
  const allowed = tx
    .select({ id: familyMembers.id })
    .from(familyMembers)
    .innerJoin(user, eq(user.id, familyMembers.userId))
    .innerJoin(userProfiles, eq(userProfiles.userId, user.id))
    .innerJoin(families, eq(familyMembers.familyId, families.id))
    .innerJoin(childProfiles, eq(childProfiles.familyId, families.id))
    .innerJoin(childCredentials, eq(childCredentials.childId, childProfiles.id))
    .where(
      and(
        eq(familyMembers.userId, setup.userId),
        eq(user.emailVerified, true),
        eq(userProfiles.status, "active"),
        eq(familyMembers.role, "parent"),
        eq(familyMembers.status, "active"),
        eq(families.id, familyId),
        eq(families.status, "active"),
        eq(childProfiles.id, childId),
        eq(childProfiles.status, "active"),
        eq(childCredentials.familyId, familyId),
        eq(childCredentials.pinHash, pinHash),
      ),
    );
  const [consumed] = await tx
    .delete(session)
    .where(
      and(
        eq(session.id, setup.sessionId),
        eq(session.userId, setup.userId),
        gt(session.expiresAt, new Date()),
        exists(allowed),
      ),
    )
    .returning({ id: session.id });
  return Boolean(consumed);
}
