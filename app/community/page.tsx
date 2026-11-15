import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { RemovePostButton } from "@/components/account/InvestigationList";
import { CardGridSkeleton, formatSavedDate, InvestigationCard, ListMessage } from "@/components/investigations/InvestigationCard";
import { listCommunityPosts } from "@/lib/community/data";
import { summarizeInvestigation } from "@/lib/investigations/summary";
import { isAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Community" };

const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

const exploreButton = (
  <Link href="/explore" className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-white">
    Start an investigation
  </Link>
);

/**
 * Investigations that users chose to publish. Only explicit Community posts
 * appear here, never private saved investigations. Filters (region, variable,
 * period, direction) can be added above the feed once there is enough to filter.
 */
export default function CommunityPage() {
  return (
    <div className={`${interTight.variable} mx-auto max-w-6xl py-6 sm:py-10`}>
      <header className="mx-auto max-w-2xl text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Community</p>
        <h1 className="mt-3 font-headline text-4xl leading-[1.05] tracking-[-0.04em] sm:text-5xl">
          See what others <span className="text-var-rain">found</span>
        </h1>
        <p className="mt-4 text-base text-muted sm:text-lg">
          Investigations shared by Radar users. Each one reopens with the same data and method, so you can check it yourself.
        </p>
      </header>
      <section aria-label="Shared investigations" className="mt-10">
        <Suspense fallback={<CardGridSkeleton label="Loading shared investigations" />}>
          <Feed />
        </Suspense>
      </section>
    </div>
  );
}

async function Feed() {
  if (!isAuthConfigured()) {
    return (
      <ListMessage title="Community sharing is coming" action={exploreButton}>
        Shared investigations will appear here as the community grows. Sharing needs accounts, which are not set up on this deployment yet.
      </ListMessage>
    );
  }

  let posts;
  try {
    posts = await listCommunityPosts();
  } catch {
    return (
      <ListMessage title="Couldn't load the Community" action={exploreButton}>
        Shared investigations are unavailable right now. Please try again later.
      </ListMessage>
    );
  }

  if (posts.length === 0) {
    return (
      <ListMessage title="No shared investigations yet" action={exploreButton}>
        Shared investigations will appear here as the community grows. Run an analysis, choose <strong className="font-medium text-ink">Share</strong>, then{" "}
        <strong className="font-medium text-ink">Share to Community</strong> to be the first.
      </ListMessage>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <li key={post.postId}>
          <InvestigationCard
            summary={summarizeInvestigation(post)}
            title={post.title}
            meta={`Shared ${formatSavedDate(post.createdAt)}`}
            badge={post.isMine ? <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] text-muted">Yours</span> : undefined}
            actions={post.isMine ? <RemovePostButton postId={post.postId} title={post.title} /> : undefined}
          />
        </li>
      ))}
    </ul>
  );
}
