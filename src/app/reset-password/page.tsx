import { redirect } from "next/navigation";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset password — SOC Sentinel" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (await getSessionUser()) redirect("/dashboard/account");
  const { token } = await searchParams;
  return <ResetPasswordForm token={token ?? ""} />;
}
