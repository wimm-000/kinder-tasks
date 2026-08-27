import { ClipboardCheck, ListChecks, MailPlus, Shield, Smile, Users } from "lucide-react";
import { Link, useLoaderData } from "react-router";

import type { Route } from "./+types/app-family-dashboard";
import { AppPage } from "~/components/layout/app-page";
import { Button } from "~/components/ui/button";
import { requireAdultSession } from "~/lib/auth/session.server";
import { t } from "~/lib/i18n";
import { requireFamilyParent } from "~/services/families/families.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const session = await requireAdultSession(request);
  const family = await requireFamilyParent(session.auth.user.id, params.familyId);
  return { name: session.auth.user.name, family };
}
export default function FamilyDashboard() {
  const page = useLoaderData<typeof loader>();
  return (
    <AppPage
      name={page.name}
      title={page.family.familyName}
      description={t("family.dashboard.description")}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Button className="justify-start" variant="outline" asChild>
          <Link to={`/app/${page.family.familyId}/members`}>
            <Users className="size-5 text-primary" />
            {t("family.members")}
          </Link>
        </Button>
        <Button className="justify-start" variant="outline" asChild>
          <Link to={`/app/${page.family.familyId}/tasks`}>
            <ListChecks className="size-5 text-primary" />
            {t("tasks.title")}
          </Link>
        </Button>
        <Button className="justify-start" variant="outline" asChild>
          <Link to={`/app/${page.family.familyId}/requests`}>
            <ClipboardCheck className="size-5 text-secondary" />
            {t("tasks.requests.title")}
          </Link>
        </Button>
        <Button className="justify-start" variant="outline" asChild>
          <Link to={`/app/${page.family.familyId}/children`}>
            <Smile className="size-5 text-primary" />
            {t("children.title")}
          </Link>
        </Button>
        <Button className="justify-start" variant="outline" asChild>
          <Link to={`/app/${page.family.familyId}/invitations`}>
            <MailPlus className="size-5 text-secondary" />
            {t("family.invitations")}
          </Link>
        </Button>
        <Button className="justify-start" variant="outline" asChild>
          <Link to={`/app/${page.family.familyId}/privacy`}>
            <Shield className="size-5 text-secondary" />
            Privacidad familiar
          </Link>
        </Button>
      </div>
    </AppPage>
  );
}
