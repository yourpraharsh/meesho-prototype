import './PdpDeliveryAddressRow.css'

export default function PdpDeliveryAddressRow({
  deliveryEta,
  addressSnippet,
  onChangeAddress,
  freeDelivery = true,
  /* Pickup regulars on the pickup price: the ETA is when it reaches their store */
  pickup = false,
}) {
  if (!deliveryEta) return null

  return (
    <section className="pdp-delivery-address-row" aria-label={`${pickup ? 'Reaches the store by' : 'Delivery by'} ${deliveryEta}`}>
      <div className="pdps-delivery__info">
        <p className="pdp-delivery-address-row__text pdps-delivery__eta">
          {freeDelivery && <span className="pdp-delivery-address-row__free">Free </span>}
          {pickup ? 'pickup · reaches the store by' : 'Delivery by'} <strong>{deliveryEta}</strong>
        </p>
        {addressSnippet && (
          <p className="pdps-delivery__address">at {addressSnippet}</p>
        )}
      </div>
      <button type="button" className="pdp-delivery-address-row__change" onClick={onChangeAddress}>
        Change
      </button>
    </section>
  )
}
