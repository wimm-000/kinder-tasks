import { ArrowLeft } from "lucide-react";
import { data, Link, useLoaderData } from "react-router";

import type { Route } from "./+types/app-family-tasks";
import { AppPage } from "~/components/layout/app-page";
import { SortableTaskList } from "~/components/tasks/sortable-task-list";
import { Button } from "~/components/ui/button";
import { requireAdultSession } from "~/lib/auth/session.server";
import { t } from "~/lib/i18n";
import { requireSameOrigin } from "~/lib/security/origin.server";
import { reorderTasksSchema } from "~/schemas/tasks";
import { listFamilyTasks, reorderTasks } from "~/services/tasks/tasks.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const session = await requireAdultSession(request);
  return {
    name: session.auth.user.name,
    ...(await listFamilyTasks(session.auth.user.id, params.familyId)),
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  requireSameOrigin(request);
  const session = await requireAdultSession(request);
  const form = await request.formData();
  if (form.get("intent") !== "reorder") {
    return data({ error: t("tasks.order.invalid") }, { status: 400 });
  }

  let taskIds: unknown;
  try {
    taskIds = JSON.parse(String(form.get("taskIds")));
  } catch {
    return data({ error: t("tasks.order.invalid") }, { status: 400 });
  }
  const parsed = reorderTasksSchema.safeParse({ taskIds });
  if (!parsed.success) return data({ error: t("tasks.order.invalid") }, { status: 400 });

  const savedTaskIds = await reorderTasks(
    session.auth.user.id,
    params.familyId,
    parsed.data.taskIds,
  );
  if (!savedTaskIds) return data({ error: t("tasks.order.changed") }, { status: 409 });
  return { taskIds: savedTaskIds };
}

export default function FamilyTasks() {
  const page = useLoaderData<typeof loader>();
  return (
    <AppPage name={page.name} title={t("tasks.title")} description={t("tasks.description")}>
      <div className="flex flex-wrap gap-3">
        <Button variant="ghost" asChild>
          <Link to={`/app/${page.context.familyId}`}>
            <ArrowLeft className="size-4" />
            {t("tasks.backToFamily")}
          </Link>
        </Button>
        <Button asChild>
          <Link to={`/app/${page.context.familyId}/tasks/new`}>{t("tasks.create")}</Link>
        </Button>
      </div>
      <SortableTaskList familyId={page.context.familyId} tasks={page.tasks} />
    </AppPage>
  );
}
