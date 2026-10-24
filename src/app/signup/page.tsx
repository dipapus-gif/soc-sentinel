import { redirect } from "next/navigation";
import AuthForm from "@/components/auth/AuthForm";
import { getSessionUser, safeNextPath } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create account — SOC Sentinel" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNextPath(next);
  if (await getSessionUser()) redirect(target);
  return <AuthForm mode="signup" next={target} />;
}
