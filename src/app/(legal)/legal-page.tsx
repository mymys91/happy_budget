import { getTranslations } from "next-intl/server";

import { getContactEmail } from "@/lib/env";

type Section = { title: string; body: string[] };

/** Renders /privacy or /terms from the "legal" messages, in the user's language. */
export async function LegalPage({ page }: { page: "privacy" | "terms" }) {
  const t = await getTranslations(`legal.${page}`);
  const common = await getTranslations("legal");
  const sections = t.raw("sections") as Section[];
  const contact = getContactEmail();

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{common("updated")}</p>
        <p className="text-muted-foreground">{t("intro")}</p>
      </header>
      {sections.map((s) => (
        <section key={s.title} className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{s.title}</h2>
          {s.body.map((paragraph) => (
            <p key={paragraph} className="leading-relaxed">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{common("contactTitle")}</h2>
        <p className="leading-relaxed">
          {contact ? (
            <>
              {common("contactEmail")}{" "}
              <a href={`mailto:${contact}`} className="font-semibold text-primary hover:underline">
                {contact}
              </a>
            </>
          ) : (
            common("contactSettings")
          )}
        </p>
      </section>
    </article>
  );
}
