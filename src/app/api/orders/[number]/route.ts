import { NextResponse } from "next/server";
import { getOrderRepository } from "@/server/repositories/get-order-repository";
import { patchOrderSchema } from "@/server/schemas/patch-order";
import { OrderService } from "@/server/services/order-service";
import {
  mapRouteError,
  validationErrorResponse,
} from "@/server/http/errors";

type RouteContext = {
  params: Promise<{ number: string }>;
};

function createOrderService(): OrderService {
  return new OrderService(getOrderRepository());
}

export async function GET(
  _request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const { number } = await context.params;
    const view = await createOrderService().getOrderView(number);
    return NextResponse.json(view, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return mapRouteError(error);
  }
}

export async function PATCH(
  request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const { number } = await context.params;

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return validationErrorResponse();
    }

    const parsed = patchOrderSchema.safeParse(payload);
    if (!parsed.success) {
      return validationErrorResponse();
    }

    const view = await createOrderService().patchOrder(number, parsed.data);
    return NextResponse.json(view);
  } catch (error) {
    return mapRouteError(error);
  }
}
