import { OrderTrackerView } from "@/components/OrderTrackerView";

export default async function OrderStatusPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <OrderTrackerView orderCode={code} />;
}
