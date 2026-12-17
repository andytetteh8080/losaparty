const form = document.querySelector('#ticketCheckoutForm');
if (form) {
  const message = document.querySelector('#checkoutMessage');
  const quantity = form.elements.quantity;
  const total = document.querySelector('#checkoutTotal');
  const button = document.querySelector('#checkoutSubmit');
  const confirmation = document.querySelector('#ticketConfirmation');
  const heading = document.querySelector('#confirmationHeading');
  const summary = document.querySelector('#confirmationSummary');
  const codeList = document.querySelector('#ticketCodeList');
  const printButton = document.querySelector('#printTickets');

  function updateTotal() { total.textContent = 'GH₵ ' + (100 * Number(quantity.value)).toFixed(2); }
  quantity.addEventListener('change', updateTotal);
  updateTotal();

  function renderTickets(order) {
    message.classList.remove('is-loading');
    heading.textContent = 'Your ticket' + (order.quantity === 1 ? ' is' : 's are') + ' ready.';
    summary.textContent = order.name + ', your payment of GH₵ ' + Number(order.amountGhs).toFixed(2) + ' is confirmed. Save or print ' + order.quantity + ' ticket' + (order.quantity === 1 ? '' : 's') + ' below.';
    if (order.emailStatus === 'sent') message.textContent = 'Payment confirmed. Ticket confirmation sent to ' + order.email + '.';
    else if (order.emailStatus === 'failed') message.textContent = 'Payment confirmed. Email could not be sent yet; refresh this page to retry. Your ticket codes are ready below.';
    else if (order.emailStatus === 'not_configured') message.textContent = 'Payment confirmed. Email confirmation is not configured yet; save or print your ticket codes below.';
    else message.textContent = 'Payment confirmed. Your ticket confirmation is being sent to ' + order.email + '.';
    codeList.replaceChildren();
    order.tickets.forEach((ticket, index) => {
      const card = document.createElement('article');
      card.className = 'ticket-code-card ticket-tone-' + (index % 3 + 1);
      card.style.setProperty('--ticket-order', String(index));
      card.setAttribute('aria-label', 'Great Leraticans party ticket ' + String(index + 1) + ' for ' + order.name);

      const main = document.createElement('div');
      main.className = 'ticket-card-main';
      const brand = document.createElement('div');
      brand.className = 'ticket-brandmark';
      const brandGreat = document.createElement('span');
      brandGreat.textContent = 'GREAT';
      const brandLerato = document.createElement('strong');
      brandLerato.textContent = 'LERATO';
      const brandMotto = document.createElement('small');
      brandMotto.textContent = 'ALUMNI / ONE FAMILY';
      brand.append(brandGreat, brandLerato, brandMotto);
      const paid = document.createElement('span');
      paid.className = 'ticket-paid';
      paid.textContent = 'PAYMENT CONFIRMED';
      const brandRow = document.createElement('div');
      brandRow.className = 'ticket-brand-row';
      brandRow.append(brand, paid);
      const eventName = document.createElement('h3');
      eventName.className = 'ticket-event-name';
      eventName.textContent = 'GREAT LERATICANS PARTY';
      const meta = document.createElement('div');
      meta.className = 'ticket-event-meta';
      const date = document.createElement('span');
      date.textContent = '1 JANUARY 2027';
      const venue = document.createElement('span');
      venue.textContent = 'VENUE TO BE ANNOUNCED';
      meta.append(date, venue);
      const attendee = document.createElement('div');
      attendee.className = 'ticket-attendee';
      const attendeeLabel = document.createElement('span');
      attendeeLabel.textContent = 'ISSUED TO';
      const attendeeName = document.createElement('strong');
      attendeeName.textContent = order.name;
      attendee.append(attendeeLabel, attendeeName);
      main.append(brandRow, eventName, meta, attendee);

      const stub = document.createElement('div');
      stub.className = 'ticket-card-stub';
      const ticketNumber = document.createElement('span');
      ticketNumber.className = 'ticket-number';
      ticketNumber.textContent = 'TICKET ' + String(index + 1).padStart(2, '0') + ' / ' + String(order.tickets.length).padStart(2, '0');
      const admit = document.createElement('span');
      admit.className = 'ticket-admit';
      admit.textContent = 'ADMIT ONE';
      const codeLabel = document.createElement('span');
      codeLabel.className = 'ticket-code-label';
      codeLabel.textContent = 'UNIQUE ENTRY CODE';
      const code = document.createElement('strong');
      code.className = 'ticket-unique-code';
      code.textContent = ticket.code;
      const barcode = document.createElement('div');
      barcode.className = 'ticket-barcode';
      barcode.setAttribute('aria-hidden', 'true');
      const codeHelp = document.createElement('small');
      codeHelp.textContent = 'Keep this code for entry';
      stub.append(ticketNumber, admit, codeLabel, code, barcode, codeHelp);
      card.append(main, stub);
      codeList.append(card);
    });
    document.body.classList.add('ticket-issued');
    confirmation.hidden = false;
    form.hidden = true;
    document.querySelector('.purchase-steps').hidden = true;
    confirmation.scrollIntoView({ behavior:'smooth', block:'center' });
  }

  async function verifyPayment(reference) {
    message.textContent = 'Checking your payment securely with Paystack…';
    button.disabled = true;
    try {
      const response = await fetch('/api/paystack/verify?reference=' + encodeURIComponent(reference), { cache:'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'We could not verify this payment.');
      if (result.paid) renderTickets(result);
      else {
        message.classList.remove('is-loading');
        message.textContent = 'Payment status: ' + String(result.status || 'pending') + '. Wait a moment, then refresh this page to check again.';
        button.disabled = false;
      }
    } catch (error) {
      message.textContent = error.message || 'We could not verify your payment. Keep your reference and try again.';
      button.disabled = false;
    }
  }

  const reference = new URLSearchParams(window.location.search).get('reference');
  if (reference) verifyPayment(reference);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    message.classList.add('is-loading');
    message.textContent = 'Preparing your secure payment…';
    button.disabled = true;
    try {
      const payload = {
        name:form.elements.name.value.trim(),
        email:form.elements.email.value.trim(),
        quantity:Number(quantity.value)
      };
      const response = await fetch('/api/paystack/initialize', {
        method:'POST',
        headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Checkout could not be started.');
      if (!result.accessCode) throw new Error('Paystack did not return a secure checkout code. Please try again.');
      if (typeof window.PaystackPop !== 'function') {
        if (result.authorizationUrl && result.authorizationUrl.startsWith('https://checkout.paystack.com/')) {
          message.textContent = 'Opening Paystack secure checkout…';
          window.location.assign(result.authorizationUrl);
          return;
        }
        throw new Error('Secure Paystack checkout could not load. Please try again.');
      }
      const popup = new window.PaystackPop();
      popup.resumeTransaction(result.accessCode, {
        onLoad:() => {
          message.classList.remove('is-loading');
          message.textContent = 'Complete payment in the secure Paystack panel. Your tickets will appear here.';
        },
        onSuccess:transaction => {
          const paidReference = transaction.reference || transaction.trxref || result.reference;
          if (paidReference) verifyPayment(paidReference);
          else {
            message.classList.remove('is-loading');
            message.textContent = 'Payment received. We are checking the transaction before issuing your tickets.';
          }
        },
        onCancel:() => {
          message.classList.remove('is-loading');
          message.textContent = 'Payment cancelled. Your order is saved here whenever you are ready to try again.';
          button.disabled = false;
        },
        onError:error => {
          message.classList.remove('is-loading');
          message.textContent = error?.message || 'Paystack could not open. Please try again.';
          button.disabled = false;
        }
      });
    } catch (error) {
      message.classList.remove('is-loading');
      message.textContent = error.message || 'Checkout could not be started. Please try again.';
      button.disabled = false;
    }
  });
  printButton.addEventListener('click', () => window.print());
}




