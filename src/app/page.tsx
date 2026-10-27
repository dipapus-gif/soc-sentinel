import { redirect } from "next/navigation";

// SOC Sentinel is a desktop app, so there is no public home page: go to the dashboard
// (which sends people who are not signed in to the sign-in screen).
export default function Home() {
  redirect("/dashboard");
}
