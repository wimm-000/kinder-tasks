import { ArrowLeft } from "lucide-react";
import { Form, Link, redirect, useActionData, useLoaderData } from "react-router";

import type { Route } from "./+types/app-family-children-new";
import { ProfileAvatar } from "~/components/children/profile-avatar";
import { FormMessage } from "~/components/feedback/form-message";
import { AppPage } from "~/components/layout/app-page";
import { Button } from "~/components/ui/button";
import { TextField } from "~/components/ui/text-field";
import { CHILD_AVATARS, avatarColors, avatarLabels } from "~/features/children/profile-options";
import { requireAdultSession } from "~/lib/auth/session.server";
import { t } from "~/lib/i18n";
import { requireSameOrigin } from "~/lib/security/origin.server";
import { createChildSchema } from "~/schemas/children";
import { createChild } from "~/services/children/children.server";
import { requireFamilyParent } from "~/services/families/families.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const session = await requireAdultSession(request);
  await requireFamilyParent(session.auth.user.id, params.familyId);
  return { name: session.auth.user.name, familyId: params.familyId };
}
export async function action({ request, params }: Route.ActionArgs) {
  requireSameOrigin(request);
  const session = await requireAdultSession(request);
  const form = Object.fromEntries(await request.formData());
  const avatar = CHILD_AVATARS.find((key) => key === form.avatarKey);
  const parsed = createChildSchema.safeParse({
    ...form,
    profileColor: avatar && avatarColors[avatar],
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const id = await createChild({
    userId: session.auth.user.id,
    familyId: params.familyId,
    ...parsed.data,
  });
  throw redirect(`/app/${params.familyId}/children?setup=choose&created=${id}`);
}
export default function NewChild() {
  const page = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  return (
    <AppPage
      name={page.name}
      title={t("children.create")}
      description="Primero crea el perfil. Después podrás elegir dónde usar el modo infantil."
    >
      <Button className="mb-6" variant="ghost" asChild>
        <Link to={`/app/${page.familyId}/children`}>
          <ArrowLeft className="size-4" />
          {t("children.backToList")}
        </Link>
      </Button>
      <ChildForm error={result?.error} />
    </AppPage>
  );
}

function ChildForm({ error }: { error?: string }) {
  return (
    <Form
      className="max-w-xl space-y-5 rounded-[1.75rem] border bg-card/80 p-5 sm:p-7"
      method="post"
    >
      <TextField name="alias" label="Nombre o apodo" required maxLength={40} />
      <fieldset>
        <legend className="mb-3 text-sm font-bold">Elige un personaje</legend>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {CHILD_AVATARS.map((value) => (
            <label key={value} className="flex cursor-pointer flex-col items-center gap-2 text-sm">
              <input
                className="peer sr-only"
                type="radio"
                name="avatarKey"
                value={value}
                defaultChecked={value === "fox"}
              />
              <ProfileAvatar
                avatar={value}
                color={avatarColors[value]}
                className="peer-checked:ring-2 peer-checked:ring-primary peer-checked:ring-offset-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4"
              />
              <span className="peer-checked:font-bold">{avatarLabels[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextField
        name="pin"
        autoComplete="new-password"
        maxLength={6}
        minLength={4}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        label={t("children.pin")}
        hint={t("children.pinHint")}
        required
      />
      <TextField
        name="confirmPin"
        autoComplete="new-password"
        maxLength={6}
        minLength={4}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        label={t("children.confirmPin")}
        required
      />
      <FormMessage message={error} />
      <Button type="submit">{t("children.save")}</Button>
    </Form>
  );
}
