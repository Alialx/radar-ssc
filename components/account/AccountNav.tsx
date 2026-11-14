import Link from "next/link";
import { signOut } from "@/lib/auth/actions";
import { getCurrentUser } from "@/lib/auth/user";
import { isAuthConfigured } from "@/lib/supabase/config";

/** Header account area. Reads the session, so it renders inside <Suspense>. Hidden when accounts are off. */
export async function AccountNav() {
  if (!isAuthConfigured()) return null;
  const user = await getCurrentUser();

  if (!user) {
    return (
      <Link href="/sign-in" className="rounded-[var(--radius-control)] bg-wash px-4 py-2 text-sm font-medium hover:bg-line">
        Sign in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2 sm:gap-4">
      <Link href="/investigations" className="rounded-[var(--radius-control)] bg-wash px-3 py-2 text-sm font-medium hover:bg-line sm:px-4">
        My investigations
      </Link>
      <span className="hidden max-w-48 truncate text-sm text-muted md:inline" title={user.email}>
        {user.email}
      </span>
      <form action={signOut}>
        <button type="submit" className="text-sm text-muted hover:text-ink">
          Sign out
        </button>
      </form>
    </div>
  );
}
