import { redirect } from "next/navigation";
import PhotoCardStudio from "@/components/PhotoCardStudio";
import { getServerSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  return <PhotoCardStudio adminEmail={session.email} />;
}
