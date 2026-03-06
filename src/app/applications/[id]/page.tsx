import { ApplicationWorkspace } from "@/components/application/application-workspace";

export default async function ApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <ApplicationWorkspace applicationId={id} />;
}
