import type { Payer } from "@/domain/types";

type PayerCardProps = {
  payer: Payer;
};

export function PayerCard({ payer }: PayerCardProps) {
  return (
    <section className="border border-border bg-card p-3.5">
      <h2 className="text-sm font-semibold text-ink">Плательщик</h2>
      <p className="mt-1.5 text-sm font-medium text-ink">{payer.name}</p>
      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex gap-3">
          <dt className="w-36 shrink-0 text-muted">ИНН</dt>
          <dd className="min-w-0 font-mono text-ink">{payer.inn}</dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-36 shrink-0 text-muted">КПП</dt>
          <dd className="min-w-0 font-mono text-ink">{payer.kpp}</dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-36 shrink-0 text-muted">Адрес</dt>
          <dd className="min-w-0 text-ink">{payer.address}</dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-36 shrink-0 text-muted">Электронная почта</dt>
          <dd className="min-w-0 break-all text-ink">{payer.email}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs leading-snug text-muted">
        Вымышленные учебные реквизиты · не для реальных платежей
      </p>
      <p className="sr-only">{payer.note}</p>
    </section>
  );
}
