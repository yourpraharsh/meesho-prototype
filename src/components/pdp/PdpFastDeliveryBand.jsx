import './PdpFastDeliveryBand.css'

/* `pickup` (Pickup regulars on the pickup price): the ETA is when it reaches their store */
export default function PdpFastDeliveryBand({ deliveryEta, addressSnippet, onChangeAddress, pickup = false }) {
  if (!deliveryEta) return null

  return (
    <section className="pdp-fast-delivery-band" aria-label={`${pickup ? 'Reaches the store by' : 'Delivery by'} ${deliveryEta}`}>
      <div className="pdp-fast-delivery-band__row">
        <div className="pdp-fast-delivery-band__copy">
          <p className="pdp-fast-delivery-band__eta">
            {pickup ? 'Free pickup · reaches the store by' : 'Free Delivery by'} <strong>{deliveryEta}</strong>
          </p>
          {addressSnippet && (
            <p className="pdp-fast-delivery-band__address">at {addressSnippet}</p>
          )}
        </div>
        <button type="button" className="pdp-fast-delivery-band__change" onClick={onChangeAddress}>
          Change
        </button>
      </div>
    </section>
  )
}
