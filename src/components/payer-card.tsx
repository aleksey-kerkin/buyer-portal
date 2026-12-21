import type { Payer } from "@/domain/types";

type PayerCardProps = {
  payer: Payer;
};

export function PayerCard({ payer }: PayerCardProps) {
  return (
    <section className="border border-border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-ink">Плательщик</h2>
      <p className="mt-3 font-medium text-ink">{payer.name}</p>
      <dl className="mt-3 grid gap-2 text-sm">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-muted">ИНН</dt>
          <dd className="font-mono text-ink">{payer.inn}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-muted">КПП</dt>
          <dd className="font-mono text-ink">{payer.kpp}</dd>
        </div>
        <div>
          <dt className="text-muted">Адрес</dt>
          <dd className="mt-0.5 text-ink">{payer.address}</dd>
        </div>
        <div>
          <dt className="text-muted">Электронная почта</dt>
          <dd className="mt-0.5 break-all text-ink">{payer.email}</dd>
        </div>
      </dl>
      <p className="mt-4 border border-border bg-canvas px-3 py-2 text-sm leading-relaxed text-muted">
        {payer.note}
      </p>
    </section>
  );
}
