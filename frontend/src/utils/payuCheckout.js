/**
 * Programmatically submits a hidden POST form to PayU Hosted Checkout
 * using server-signed SHA-512 parameters.
 */
export function submitPayUForm(checkoutPayload) {
  if (!checkoutPayload?.payment_url || !checkoutPayload?.params) {
    throw new Error('Missing PayU checkout parameters.');
  }

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = checkoutPayload.payment_url;
  form.style.display = 'none';

  Object.entries(checkoutPayload.params).forEach(([key, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = value == null ? '' : String(value);
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
}
