import { getCurrentUser } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { ProfileClient } from "@/components/settings/ProfileClient";

export const dynamic = "force-dynamic";

export default async function ProfileSettingsPage() {
  const user = (await getCurrentUser())!;
  // read the latest image straight from the DB (the session copy may be stale)
  const db = await prisma.user.findUnique({
    where: { id: user.id },
    select: { name: true, email: true, image: true, color: true },
  });
  return (
    <ProfileClient
      name={db?.name ?? user.name ?? null}
      email={db?.email ?? user.email}
      image={db?.image ?? null}
      color={db?.color ?? user.color}
    />
  );
}
