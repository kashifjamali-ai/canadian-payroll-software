"use client";

type RateQuantityAmountProps = {
  rateLabel: string;
  quantityLabel: string;
  amountLabel: string;
  rate: string;
  quantity: string;
  onRateChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  rateHint?: string;
  quantityHint?: string;
  rateReadOnly?: boolean;
  locale: string;
};

/** Shared rate × quantity = amount input block (Enter Pay + contractor payments). */
export function RateQuantityAmount({
  rateLabel,
  quantityLabel,
  amountLabel,
  rate,
  quantity,
  onRateChange,
  onQuantityChange,
  rateHint,
  quantityHint,
  rateReadOnly,
  locale,
}: RateQuantityAmountProps) {
  const rateN = Number(rate) || 0;
  const qtyN = Number(quantity) || 0;
  const amount = Math.round((rateN * qtyN + Number.EPSILON) * 100) / 100;
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CAD",
  }).format(amount);

  return (
    <div className="form-grid form-grid-compact rate-quantity-amount">
      <label>
        {rateLabel}
        <input
          type="number"
          min="0"
          step="0.01"
          value={rate}
          readOnly={rateReadOnly}
          onChange={(e) => onRateChange(e.target.value)}
        />
        {rateHint ? <span className="field-hint">{rateHint}</span> : null}
      </label>
      <label>
        {quantityLabel}
        <input
          type="number"
          min="0"
          step="0.01"
          value={quantity}
          onChange={(e) => onQuantityChange(e.target.value)}
          required
        />
        {quantityHint ? <span className="field-hint">{quantityHint}</span> : null}
      </label>
      <label className="form-grid-full">
        {amountLabel}
        <input type="text" value={money} readOnly aria-live="polite" />
      </label>
    </div>
  );
}

export function computeRateTimesQuantity(rate: string | number, quantity: string | number) {
  const rateN = Number(rate) || 0;
  const qtyN = Number(quantity) || 0;
  return Math.round((rateN * qtyN + Number.EPSILON) * 100) / 100;
}
