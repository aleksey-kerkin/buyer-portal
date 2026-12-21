import { NextResponse } from "next/server";
import { getOrderRepository } from "@/server/repositories/get-order-repository";
import { buildInvoicePdf } from "@/server/pdf/invoice-pdf";
import { errorResponse, mapRouteError } from "@/server/http/errors";

type RouteContext = {
  params: Promise<{ number: string }>;
};

export async function GET(
  request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const { number } = await context.params;
    const order = await getOrderRepository().getByNumber(number);
    if (!order) {
      return errorResponse(404, "ORDER_NOT_FOUND", "Заказ не найден.");
    }

    const pdf = await buildInvoicePdf(order);
    const download =
      new URL(request.url).searchParams.get("download") === "1";
    const disposition = download
      ? `attachment; filename="invoice-${order.invoice.number}.pdf"`
      : "inline";

    return new NextResponse(Buffer.from(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disposition,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return mapRouteError(error);
  }
}
