import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { InvestigationList, RemovePostButton, type InvestigationItem } from "@/components/account/InvestigationList";
import { CardGridSkeleton, formatSavedDate, InvestigationCard, ListMessage } from "@/components/investigations/InvestigationCard";
import { getCurrentUser } from "@/lib/auth/user";
import { listMyCommunityPosts } from "@/lib/community/data";
import type { CommunityPost } from "@/lib/community/schema";
import { listMyInvestigations } from "@/lib/investigations/data";
import { summarizeInvestigation } from "@/lib/investigations/summary";
import { isAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "My investigations" };

const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

const exploreButton = (
  <Link href="/explore" className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-white">
    Start an investigation
  </Link>
);

/** The signed-in user's private saved investigations, and what they have shared to the Community. */
export default function InvestigationsPage() {
  return (
    <div className={`${interTight.variable} mx-auto max-w-6xl py-6 sm:py-10`}>
      <header className="mx-auto max-w-2xl text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Your library</p>
        <h1 className="mt-3 font-headline text-4xl leading-[1.05] tracking-[-0.04em] sm:text-5xl">My investigations</h1>
        <p className="mt-4 text-base text-muted sm:text-lg">Saved investigations are private to you. Opening one recomputes it from the current data.</p>
      </header>
      <div className="mt-10">
        <Suspense fallback={<CardGridSkeleton label="Loading your investigations" />}>
          <Library />
        </Suspense>
      </div>
    </div>
  );
}

async function Library() {
  if (!isAuthConfigured()) {
    return (
      <ListMessage title="Accounts are not set up here" action={exploreButton}>
        This deployment runs without accounts. You can still explore every investigation as a guest and share it with Copy link or a summary image.
      </ListMessage>
    );
  }
  const user = await getCurrentUser();
  if (!user) {
    return (
      <ListMessage
        title="Sign in to see your investigations"
        action={
          <Link href="/sign-in?next=/investigations" className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-white">
            Sign in
          </Link>
        }
      >
        Saving needs an account. Exploring does not:{" "}
        <Link href="/explore" className="font-medium text-ink underline underline-offset-2">
          continue as a guest
        </Link>
        .
      </ListMessage>
    );
  }

  let saved;
  let posts: CommunityPost[] = [];
  try {
    [saved, posts] = await Promise.all([listMyInvestigations(), listMyCommunityPosts().catch(() => [])]);
  } catch {
    return (
      <ListMessage title="Couldn't load your investigations" action={exploreButton}>
        Saved investigations are unavailable right now. Please try again later.
      </ListMessage>
    );
  }

  const items: InvestigationItem[] = saved.map((s) => ({
    shareId: s.shareId,
    title: s.title,
    savedLabel: `Saved ${formatSavedDate(s.createdAt)}`,
    summary: summarizeInvestigation(s),
  }));

  return (
    <div className="space-y-14">
      <section aria-labelledby="saved-title">
        <h2 id="saved-title" className="mb-4 font-headline text-2xl tracking-[-0.02em]">
          Saved <span className="font-sans text-base font-normal text-muted">· {items.length}</span>
        </h2>
        {items.length === 0 ? (
          <ListMessage title="No saved investigations yet" action={exploreButton}>
            Pick a variable, a state and a period, then choose <strong className="font-medium text-ink">Save</strong> on the result.
          </ListMessage>
        ) : (
          <InvestigationList items={items} />
        )}
      </section>

      <section aria-labelledby="shared-title">
        <h2 id="shared-title" className="font-headline text-2xl tracking-[-0.02em]">
          Shared to Community <span className="font-sans text-base font-normal text-muted">· {posts.length}</span>
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          Public copies on the{" "}
          <Link href="/community" className="underline underline-offset-2 hover:text-ink">
            Community page
          </Link>
          . Removing one does not delete a saved investigation.
        </p>
        {posts.length === 0 ? (
          <p className="text-sm text-muted">Nothing shared yet. Use Share on a result to publish it.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <li key={post.postId}>
                <InvestigationCard
                  summary={summarizeInvestigation(post)}
                  title={post.title}
                  meta={`Shared ${formatSavedDate(post.createdAt)}`}
                  badge={<span className="rounded-full bg-ink px-2 py-0.5 text-[11px] text-white">Public</span>}
                  actions={<RemovePostButton postId={post.postId} title={post.title} />}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
