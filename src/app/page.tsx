import { BuyerPortal } from "@/components/buyer-portal";
import { getOrderRepository } from "@/server/repositories/get-order-repository";
import { OrderService } from "@/server/services/order-service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ORDER_NUMBER = "853933";

export default async function Home() {
  const service = new OrderService(getOrderRepository());

  try {
    const initialOrder = await service.getOrderView(ORDER_NUMBER);
    return <BuyerPortal initialOrder={initialOrder} />;
  } catch {
    return <BuyerPortal initialOrder={null} />;
  }
}
