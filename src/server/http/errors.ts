import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  OrderConflictError,
  OrderNotFoundError,
} from "@/server/services/order-service";

export type ApiErrorCode =
  | "ORDER_NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "INTERNAL_ERROR";

export function errorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function validationErrorResponse(): NextResponse {
  return errorResponse(400, "VALIDATION_ERROR", "Некорректный запрос.");
}

export function mapRouteError(error: unknown): NextResponse {
  if (error instanceof OrderNotFoundError) {
    return errorResponse(404, "ORDER_NOT_FOUND", "Заказ не найден.");
  }

  if (error instanceof OrderConflictError) {
    return errorResponse(409, "CONFLICT", "Действие сейчас недоступно.");
  }

  if (error instanceof ZodError || error instanceof SyntaxError) {
    return validationErrorResponse();
  }

  return errorResponse(500, "INTERNAL_ERROR", "Внутренняя ошибка.");
}
