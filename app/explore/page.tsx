import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageTitle } from "@/components/layout/PageTitle";
import { FixtureNotice } from "@/components/ui/FixtureNotice";
import { StepIndicator } from "@/components/layout/StepIndicator";
import { VariableCard } from "@/components/variable/VariableCard";
import { catalogue, getProduct, isFixture, variableStatus } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Choose a variable" };

/** Step 1 of the journey — pick an Earth science variable. */
export default function ChooseVariablePage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Explore" }]} />
      <StepIndicator current={1} />
      <PageTitle
        title="What do you want to investigate?"
        subtitle="Pick an Earth science variable. Only variables with verified data can be explored."
      />
      <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {catalogue.variables.map((variable) => {
          const status = variableStatus(variable);
          return (
            <li key={variable.id}>
              <VariableCard
                variable={variable}
                product={getProduct(variable.productId)}
                readiness={status.readiness}
                reason={status.reason}
                readyRegions={status.readyRegions}
                href={`/explore/${variable.id}`}
              />
            </li>
          );
        })}
      </ul>
    </>
  );
}
