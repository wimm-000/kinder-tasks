import { ChevronRight, MonitorSmartphone, Smartphone } from "lucide-react";
import { useState } from "react";
import { Form, Link, useNavigation } from "react-router";

import { FormMessage } from "~/components/feedback/form-message";
import { AppPage } from "~/components/layout/app-page";
import { Button } from "~/components/ui/button";
import { TextField } from "~/components/ui/text-field";
import { t } from "~/lib/i18n";

const choices = [
  {
    step: "here",
    icon: Smartphone,
    title: "En este dispositivo",
    description: "Prepara este navegador para que los niños entren con su PIN.",
  },
  {
    step: "away",
    icon: MonitorSmartphone,
    title: "En otro dispositivo",
    description: "Envía un enlace para preparar otra tablet, móvil u ordenador.",
  },
];

export function DeviceSetup({
  step,
  adult,
  familyId,
  created,
  error,
}: {
  step: "choose" | "here" | "away";
  adult: string;
  familyId: string;
  created?: { alias: string };
  error?: string;
}) {
  const base = `/app/${familyId}/children`;
  const navigation = useNavigation();
  const here = step === "here";
  if (step === "choose") {
    return (
      <AppPage
        name={adult}
        title="¿Dónde usarán Kinder Tasks?"
        description={`${created ? `Ya has creado el perfil de ${created.alias}. ` : ""}El modo infantil incluye a todos los perfiles activos de la familia. Si ya preparaste el dispositivo, basta con volver a abrir el modo infantil.`}
      >
        <div className="max-w-2xl space-y-3">
          {choices.map(({ step, icon: Icon, title, description }) => (
            <Link
              key={step}
              to={`?setup=${step}`}
              className="flex items-center gap-4 rounded-3xl border bg-card p-5 transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon aria-hidden className="size-7 shrink-0 text-primary" />
              <div>
                <h2 className="font-display text-xl font-semibold">{title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{description}</p>
              </div>
              <ChevronRight aria-hidden className="ml-auto size-5 shrink-0" />
            </Link>
          ))}
          <div className="flex flex-wrap gap-2 pt-3">
            <Button asChild variant="outline">
              <Link to={`${base}/new`}>Añadir otro perfil</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to={base}>Configurar más tarde</Link>
            </Button>
          </div>
        </div>
      </AppPage>
    );
  }
  return (
    <AppPage
      name={adult}
      title={here ? "Activa el modo infantil aquí" : "Prepara otro dispositivo"}
      description={
        here
          ? "Todos los perfiles activos de tu familia aparecerán en este navegador. Cada niño entrará con su PIN."
          : "Conserva tu sesión aquí y completa la configuración en el dispositivo que usarán los niños."
      }
    >
      <div className="max-w-xl space-y-5 rounded-3xl border bg-card p-5 sm:p-7">
        {here ? (
          <Form method="post" className="space-y-5">
            <TextField
              name="name"
              label={t("children.deviceName")}
              defaultValue="Dispositivo familiar"
              hint="Puedes cambiar el nombre para reconocerlo después."
              required
              minLength={2}
              maxLength={80}
            />
            <p className="font-semibold">{t("children.authorizeWarning")}</p>
            <FormMessage message={error} />
            <Button
              type="submit"
              className="h-auto min-h-12 whitespace-normal"
              disabled={navigation.state !== "idle"}
            >
              {t("children.authorizeDevice")}
            </Button>
          </Form>
        ) : (
          <OtherDevice path={`${base}?setup=here`} />
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild variant="ghost">
          <Link to="?setup=choose">Cambiar de dispositivo</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={base}>{t("children.backToList")}</Link>
        </Button>
      </div>
    </AppPage>
  );
}

function OtherDevice({ path }: { path: string }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setMessage("Enlace copiado. Envíalo al otro dispositivo.");
    } catch {
      setMessage("Mantén pulsado el enlace o haz clic derecho para copiarlo.");
    }
  }
  return (
    <>
      <ol className="list-decimal space-y-3 pl-5">
        <li>Copia el enlace y ábrelo en el otro dispositivo.</li>
        <li>Inicia sesión con tu cuenta de adulto de esta familia.</li>
        <li>
          Pulsa «Activar el modo infantil aquí». Cuando se cierre tu sesión, entrega el dispositivo
          al niño.
        </li>
      </ol>
      <Button type="button" onClick={copy}>
        Copiar enlace
      </Button>
      <p role="status">{message}</p>
      <a className="block break-all text-sm underline" href={path}>
        {path}
      </a>
      <p className="text-sm text-muted-foreground">
        También puedes entrar en Kinder Tasks desde el otro dispositivo y elegir tu familia →
        Perfiles infantiles → Configurar modo infantil → En este dispositivo.
      </p>
    </>
  );
}
