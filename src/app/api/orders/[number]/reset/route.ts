import { NextResponse } from "next/server";
import { getOrderRepository } from "@/server/repositories/get-order-repository";
import { OrderService } from "@/server/services/order-service";
import { mapRouteError } from "@/server/http/errors";

type RouteContext = {
  params: Promise<{ number: string }>;
};

export async function POST(
  _request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const { number } = await context.params;
    const view = await new OrderService(getOrderRepository()).resetOrder(
      number,
    );
    return NextResponse.json(view);
  } catch (error) {
    return mapRouteError(error);
  }
}
