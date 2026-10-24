import { redirect } from "next/navigation";
import AuthForm from "@/components/auth/AuthForm";
import { getSessionUser, safeNextPath } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in — SOC Sentinel" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNextPath(next);
  if (await getSessionUser()) redirect(target);
  return <AuthForm mode="login" next={target} />;
}
