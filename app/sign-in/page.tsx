import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SignInForm } from "@/components/account/SignInForm";
import { Card } from "@/components/ui/Card";
import { isAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Sign in" };

/** Optional account for saving and sharing investigations. Exploring never requires it. */
export default function SignInPage() {
  return (
    <div className="mx-auto max-w-md py-8 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight">Save your investigations</h1>
      <p className="mt-2 text-muted">
        Sign in to keep a list of investigations and share them with a link. Exploring Radar never needs an account.
      </p>
      <Card className="mt-8">
        {isAuthConfigured() ? (
          <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
            <SignInForm />
          </Suspense>
        ) : (
          <p className="text-sm text-muted">Accounts are not set up on this deployment. You can still explore and copy links to share.</p>
        )}
      </Card>
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/explore" className="underline underline-offset-2 hover:text-ink">
          Continue as guest
        </Link>
      </p>
    </div>
  );
}
