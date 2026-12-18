import { getTagsLite } from "@/lib/queries/meta";
import { TagsClient } from "@/components/settings/TagsClient";

export const dynamic = "force-dynamic";

export default async function TagsPage() {
  const tags = await getTagsLite();
  return <TagsClient tags={tags} />;
}
