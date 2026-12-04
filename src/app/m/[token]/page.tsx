import { CustomerOrderView } from "@/components/CustomerOrderView";

export default async function TableOrderPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <CustomerOrderView tableToken={token} />;
}
