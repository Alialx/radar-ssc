import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import { Suspense } from "react";
import { StepNav } from "@/components/layout/StepNav";
import { IllustrativeTag } from "@/components/ui/IllustrativeTag";
import { VariableFolder } from "@/components/variable/VariableFolder";
import { isFixture } from "@/lib/catalogue";
import { isYearMonth } from "@/lib/utils/dates";
import { carryQuery } from "@/lib/explore/urls";
import { variableEntries } from "@/lib/explore/variableEntries";

export const metadata: Metadata = { title: "Choose a variable" };

/** Same heavy face as the landing headline, at a smaller size. */
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

/** Step 1 of the journey — pick an Earth science variable from the folder. ?variable=&region=&from=&to= keep earlier choices. */
export default function ChooseVariablePage({ searchParams }: PageProps<"/explore">) {
  return (
    <section className={`${interTight.variable} mx-auto flex max-w-5xl flex-col items-center py-6 text-center sm:py-10`}>
      <StepNav current={1} backHref="/" />
      <h1 className="font-headline text-4xl leading-[1.05] tracking-[-0.04em] sm:text-5xl">What do you want to investigate?</h1>
      <p className="mt-4 flex max-w-xl flex-wrap items-center justify-center gap-2 text-base text-muted sm:text-lg">
        Pick an Earth science variable. Only variables with verified data can be explored.
        {isFixture && <IllustrativeTag />}
      </p>

      <div className="mt-8 w-full md:mt-2">
        <Suspense fallback={<VariableFolder entries={variableEntries()} />}>
          <Folder searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

/** Reopens the chosen variable and carries region and period on to the next step. */
async function Folder({ searchParams }: Pick<PageProps<"/explore">, "searchParams">) {
  const query = await searchParams;
  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : undefined);
  const from = one("from");
  const to = one("to");
  const period = from && to && isYearMonth(from) && isYearMonth(to) && from <= to ? { start: from, end: to } : null;
  const carry = carryQuery({ regionId: one("region"), period });
  const entries = variableEntries().map((e) => (e.selectable ? { ...e, href: `${e.href}${carry}` } : e));
  return <VariableFolder entries={entries} initialId={one("variable")} />;
}
