import { redirect } from "next/navigation";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset password — SOC Sentinel" };

export default async function ForgotPasswordPage() {
  if (await getSessionUser()) redirect("/dashboard/account");
  return <ForgotPasswordForm />;
}
