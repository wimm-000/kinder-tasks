import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";

import type { Route } from "./+types/kids-index";
import { ProfileAvatar } from "~/components/children/profile-avatar";
import { FormMessage } from "~/components/feedback/form-message";
import { KidsPage } from "~/components/layout/kids-page";
import { Button } from "~/components/ui/button";
import { TextField } from "~/components/ui/text-field";
import { redirectAuthenticatedAdult } from "~/lib/auth/session.server";
import { t } from "~/lib/i18n";
import { requireSameOrigin } from "~/lib/security/origin.server";
import { loginSchema } from "~/schemas/auth";
import { getChildContext, listAuthorizedProfiles } from "~/services/children/child-auth.server";
import { beginSetup, cancelSetup, getSetup } from "~/services/children/first-access.server";

export async function loader({ request }: Route.LoaderArgs) {
  if (await getChildContext(request)) throw redirect("/kids/home");
  const authorized = await listAuthorizedProfiles(request);
  const setup = authorized ? null : await getSetup(request);
  const profiles = authorized?.profiles.map((p) => ({ ...p, familyName: null })) ?? setup?.profiles;
  if (profiles?.length === 1 && !new URL(request.url).searchParams.has("choose")) {
    throw redirect(`/kids/unlock/${profiles[0].id}`);
  }
  return { profiles, settingUp: Boolean(setup) };
}

export async function action({ request }: Route.ActionArgs) {
  requireSameOrigin(request);
  const form = await request.formData();
  if (form.get("intent") === "cancel") {
    throw redirect("/login", { headers: { "Set-Cookie": await cancelSetup(request) } });
  }
  await redirectAuthenticatedAdult(request);
  const input = loginSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
    rememberMe: false,
  });
  const cookie =
    input.success && (await beginSetup(request, input.data.email, input.data.password));
  if (!cookie)
    return {
      error:
        "No se pudo verificar la cuenta. Revisa el correo y la contraseña o inténtalo más tarde.",
    };
  throw redirect("/kids", { headers: { "Set-Cookie": cookie } });
}

export default function KidsIndex() {
  const page = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const navigation = useNavigation();
  if (!page.profiles)
    return (
      <KidsPage
        title={t("kids.unauthorized.title")}
        description={t("kids.unauthorized.description")}
      >
        <Form
          method="post"
          autoComplete="off"
          className="max-w-md space-y-4 rounded-3xl border bg-card p-5 sm:p-7"
        >
          <TextField
            name="email"
            type="email"
            autoComplete="off"
            required
            label="Correo del adulto"
          />
          <TextField
            name="password"
            type="password"
            autoComplete="off"
            required
            label="Contraseña del adulto"
          />
          <p className="text-sm text-muted-foreground">
            No guardes la contraseña en este dispositivo. Después de elegir el perfil y validar el
            PIN, todos los niños de esa familia podrán entrar aquí con su propio PIN.
          </p>
          <FormMessage message={result?.error} />
          <Button type="submit" className="w-full" disabled={navigation.state !== "idle"}>
            Continuar
          </Button>
        </Form>
        <Button className="mt-4" variant="ghost" asChild>
          <Link to="/login">{t("kids.adultLogin")}</Link>
        </Button>
      </KidsPage>
    );
  if (!page.profiles.length)
    return (
      <KidsPage
        title="No hay perfiles activos"
        description="Pide a un adulto que cree o active tu perfil."
      >
        <AdultAccess setup={page.settingUp} />
      </KidsPage>
    );
  return (
    <KidsPage title={t("kids.selector.title")} description={t("kids.selector.description")}>
      <div className="grid gap-4 sm:grid-cols-2">
        {page.profiles.map((profile) => (
          <Link
            className="flex min-h-24 items-center gap-4 rounded-3xl border bg-card/90 p-5 text-left shadow-sm transition hover:-translate-y-1 focus-visible:ring-2"
            key={profile.id}
            to={`/kids/unlock/${profile.id}`}
          >
            <ProfileAvatar avatar={profile.avatarKey} color={profile.profileColor} />
            <span className="min-w-0 break-words font-display text-2xl font-semibold">
              {profile.alias}
              {profile.familyName && (
                <span className="block text-base font-normal">{profile.familyName}</span>
              )}
            </span>
          </Link>
        ))}
      </div>
      <AdultAccess setup={page.settingUp} />
    </KidsPage>
  );
}

function AdultAccess({ setup }: { setup: boolean }) {
  return setup ? (
    <Form method="post">
      <Button className="mt-5" variant="ghost" name="intent" value="cancel">
        Cancelar configuración
      </Button>
    </Form>
  ) : (
    <Button className="mt-5" variant="ghost" asChild>
      <Link to="/login">{t("kids.adultLogin")}</Link>
    </Button>
  );
}
