import { Delete } from "lucide-react";
import { useState } from "react";
import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";

import type { Route } from "./+types/kids-unlock";
import { ProfileAvatar } from "~/components/children/profile-avatar";
import { FormMessage } from "~/components/feedback/form-message";
import { KidsPage } from "~/components/layout/kids-page";
import { Button } from "~/components/ui/button";
import { TextField } from "~/components/ui/text-field";
import { redirectAuthenticatedAdult } from "~/lib/auth/session.server";
import { t } from "~/lib/i18n";
import { requireSameOrigin } from "~/lib/security/origin.server";
import { unlockChildSchema } from "~/schemas/children";
import { getAuthorizedProfile, unlockChild } from "~/services/children/child-auth.server";
import { clearSetup } from "~/services/children/first-access.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  await redirectAuthenticatedAdult(request);
  const profile = await getAuthorizedProfile(request, params.profileRef);
  if (!profile) throw redirect("/kids");
  return { profile };
}
export async function action({ request, params }: Route.ActionArgs) {
  requireSameOrigin(request);
  await redirectAuthenticatedAdult(request);
  const parsed = unlockChildSchema.safeParse(Object.fromEntries(await request.formData()));
  if (!parsed.success) return { error: t("kids.unlock.error") };
  try {
    const cookies = await unlockChild(request, params.profileRef, parsed.data.pin);
    const headers = new Headers();
    if (cookies.deviceCookie) {
      headers.append("set-cookie", cookies.deviceCookie);
      headers.append("set-cookie", await clearSetup());
    }
    headers.append("set-cookie", cookies.sessionCookie);
    headers.append("set-cookie", cookies.csrfCookie);
    throw redirect("/kids/home", { headers });
  } catch (error) {
    if (error instanceof Response) throw error;
    if (typeof error === "object" && error && "data" in error)
      return { error: t("kids.unlock.error") };
    throw error;
  }
}
export default function KidsUnlock() {
  const page = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  return (
    <KidsPage compact title={`¡Hola, ${page.profile.alias}!`} description={t("kids.unlock.title")}>
      <div className="mx-auto max-w-sm rounded-[2rem] border bg-card/90 p-5 shadow-sm">
        <div className="flex justify-center">
          <ProfileAvatar avatar={page.profile.avatarKey} color={page.profile.profileColor} />
        </div>
        <PinForm key={page.profile.id} error={result?.error} />
        <Button className="mt-3 w-full" variant="ghost" asChild>
          <Link to="/kids?choose=1">Volver a los perfiles</Link>
        </Button>
        {"familyName" in page.profile ? (
          <Form method="post" action="/kids">
            <Button className="w-full" variant="ghost" name="intent" value="cancel">
              Cancelar configuración
            </Button>
          </Form>
        ) : (
          <Button className="w-full" variant="ghost" asChild>
            <Link to="/login">{t("kids.adultLogin")}</Link>
          </Button>
        )}
      </div>
    </KidsPage>
  );
}

function PinForm({ error }: { error?: string }) {
  const [pin, setPin] = useState("");
  const navigation = useNavigation();
  return (
    <Form className="mt-3 space-y-3" method="post" onSubmit={() => setPin("")}>
      <TextField
        name="pin"
        type="password"
        inputMode="none"
        className="text-center text-2xl tracking-widest"
        value={pin}
        onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
        minLength={4}
        maxLength={6}
        pattern="[0-9]*"
        autoComplete="off"
        label={t("children.pin")}
        required
      />
      <FormMessage message={error} />
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((digit) => (
          <Button
            key={digit}
            type="button"
            variant="outline"
            className={`text-xl ${digit === 0 ? "col-start-2" : ""}`}
            onClick={() => setPin((current) => (current + digit).slice(0, 6))}
          >
            {digit}
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          aria-label="Borrar última cifra"
          onClick={() => setPin((current) => current.slice(0, -1))}
        >
          <Delete aria-hidden />
        </Button>
      </div>
      <Button
        className="w-full"
        type="submit"
        disabled={pin.length < 4 || navigation.state !== "idle"}
      >
        {t("kids.unlock.submit")}
      </Button>
    </Form>
  );
}
