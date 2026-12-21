export type DemoActionType =
  | "preset"
  | "complete_pending_item"
  | "mark_paid"
  | "mark_payment_checking"
  | "reset";

const API_DEMO_ACTIONS = new Set<DemoActionType>([
  "complete_pending_item",
  "mark_payment_checking",
  "mark_paid",
  "reset",
]);

export function isApiDemoAction(actionType: string): boolean {
  return API_DEMO_ACTIONS.has(actionType as DemoActionType);
}

export function shouldAutoCollapseDemoBar(input: {
  isDesktop: boolean;
  actionType: string;
  succeeded: boolean;
}): boolean {
  return (
    !input.isDesktop &&
    input.succeeded &&
    isApiDemoAction(input.actionType)
  );
}
