import { ButtonLink } from "@/components/ui/Button";

/** Screen 1 — Discover. The animated tagline words come from the catalogue in Milestone 3. */
export default function DiscoverPage() {
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center py-16 text-center sm:py-24">
      <p className="text-sm font-medium uppercase tracking-widest text-muted">A clearer view of our changing planet</p>
      <h1 className="mt-4 font-display text-4xl font-bold tracking-tight sm:text-6xl">
        Become a data detective with Radar
      </h1>
      <p className="mt-5 text-lg text-muted sm:text-xl">
        Choose a place. Explore an Earth science signal. See what the evidence shows.
      </p>
      <div className="mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <ButtonLink href="/explore">Start exploring</ButtonLink>
        <ButtonLink href="/methods" variant="secondary">
          How Radar works
        </ButtonLink>
      </div>
    </section>
  );
}
