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
  const downloadButton = document.querySelector('#downloadTickets');
  let currentOrder = null;

  function updateTotal() { total.textContent = 'GH₵ ' + (100 * Number(quantity.value)).toFixed(2); }
  quantity.addEventListener('change', updateTotal);
  updateTotal();

  function renderTickets(order) {
    currentOrder = order;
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
    confirmation.classList.remove('reveal');
    confirmation.classList.add('is-revealed');
    form.hidden = true;
    document.querySelector('.purchase-steps').hidden = true;
    confirmation.scrollIntoView({ behavior:'smooth', block:'center' });
  }

  const escapeXml = value => String(value).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));

  function ticketSvg(order) {
    const W = 1000, H = 320, GAP = 22;
    const count = order.tickets.length;
    const totalH = count * H + (count - 1) * GAP;
    const fonts = "Arial,Helvetica,'DM Sans',sans-serif";
    const mono = "'DM Mono','Courier New',monospace";
    const stubX = W * 0.7;
    const cards = order.tickets.map((ticket, index) => {
      const y = index * (H + GAP);
      const code = String(ticket.code || '');
      let bars = '';
      let barX = stubX + 30;
      for (const ch of code) {
        const width = 1.5 + (ch.charCodeAt(0) % 3);
        bars += '<rect x="' + barX.toFixed(1) + '" y="' + (y + 232) + '" width="' + width.toFixed(1) + '" height="34" fill="#171612"/>';
        barX += width + 2.6;
      }
      return '<g>'
        + '<rect x="0" y="' + y + '" width="' + W + '" height="' + H + '" rx="20" fill="#fff8eb" stroke="#e9d9b8"/>'
        + '<rect x="0" y="' + y + '" width="10" height="' + H + '" fill="#e93832"/>'
        + '<text x="46" y="' + (y + 64) + '" font-family="' + fonts + '" font-size="26" font-weight="800" fill="#ee3e32" letter-spacing="-1">GREAT</text>'
        + '<text x="46" y="' + (y + 96) + '" font-family="' + fonts + '" font-size="30" font-weight="800" fill="#c99a1f" letter-spacing="-1">LERATO</text>'
        + '<text x="46" y="' + (y + 118) + '" font-family="' + mono + '" font-size="12" fill="#7c6a45" letter-spacing="2">ALUMNI / ONE FAMILY</text>'
        + '<text x="' + (W - 46) + '" y="' + (y + 64) + '" text-anchor="end" font-family="' + mono + '" font-size="13" font-weight="700" fill="#25834e" letter-spacing="2">PAYMENT CONFIRMED</text>'
        + '<text x="46" y="' + (y + 172) + '" font-family="' + fonts + '" font-size="38" font-weight="800" fill="#171612" letter-spacing="-1.5">GREAT LERATICANS PARTY</text>'
        + '<text x="46" y="' + (y + 206) + '" font-family="' + mono + '" font-size="15" fill="#55513f" letter-spacing="1">1 JANUARY 2027  &#183;  VENUE TO BE ANNOUNCED</text>'
        + '<text x="46" y="' + (y + 252) + '" font-family="' + mono + '" font-size="11" fill="#8a7a55" letter-spacing="2">ISSUED TO</text>'
        + '<text x="46" y="' + (y + 282) + '" font-family="' + fonts + '" font-size="24" font-weight="700" fill="#171612">' + escapeXml(order.name) + '</text>'
        + '<line x1="' + stubX + '" y1="' + (y + 22) + '" x2="' + stubX + '" y2="' + (y + H - 22) + '" stroke="#c9bd9c" stroke-width="2" stroke-dasharray="8 8"/>'
        + '<text x="' + (stubX + 30) + '" y="' + (y + 64) + '" font-family="' + mono + '" font-size="13" letter-spacing="2" fill="#8a7a55">TICKET ' + String(index + 1).padStart(2, '0') + ' / ' + String(count).padStart(2, '0') + '</text>'
        + '<text x="' + (stubX + 30) + '" y="' + (y + 96) + '" font-family="' + mono + '" font-size="13" font-weight="700" letter-spacing="2" fill="#25834e">ADMIT ONE</text>'
        + '<text x="' + (stubX + 30) + '" y="' + (y + 150) + '" font-family="' + mono + '" font-size="11" letter-spacing="2" fill="#8a7a55">UNIQUE ENTRY CODE</text>'
        + '<text x="' + (stubX + 30) + '" y="' + (y + 190) + '" font-family="' + mono + '" font-size="30" font-weight="700" fill="#171612" letter-spacing="3">' + escapeXml(code) + '</text>'
        + bars
        + '<text x="' + (stubX + 30) + '" y="' + (y + 296) + '" font-family="' + mono + '" font-size="12" fill="#8a7a55">Keep this code for entry</text>'
        + '</g>';
    }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + totalH + '" viewBox="0 0 ' + W + ' ' + totalH + '"><rect width="' + W + '" height="' + totalH + '" fill="#f4efe4"/>' + cards + '</svg>';
  }

  function downloadTickets(order) {
    const svg = ticketSvg(order);
    const size = /width="(\d+)" height="(\d+)"/.exec(svg);
    const width = Number(size[1]);
    const height = Number(size[2]);
    const scale = 2;
    message.textContent = 'Preparing your ticket image…';
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const context = canvas.getContext('2d');
      context.fillStyle = '#f4efe4';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.drawImage(image, 0, 0, width, height);
      canvas.toBlob(blob => {
        if (!blob) {
          message.textContent = 'Your browser blocked the download. Use PRINT / SAVE AS PDF instead.';
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'great-leraticans-ticket' + (order.tickets.length > 1 ? 's' : '') + '.png';
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        message.textContent = 'Ticket image saved. Open it from your downloads any time to show at the entrance.';
      }, 'image/png');
    };
    image.onerror = () => { message.textContent = 'Could not build the ticket image. Use PRINT / SAVE AS PDF instead.'; };
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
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

  // Paystack sends the buyer back with the payment reference in the URL. That reference also unlocks
  // the ticket codes, so keep it out of the address bar (history, bookmarks, shared links and the
  // Referer header) while remembering it for this tab so a refresh can still re-check the payment.
  const returnParams = new URLSearchParams(window.location.search);
  const urlReference = returnParams.get('reference') || returnParams.get('trxref');
  let reference = null;
  if (urlReference) {
    reference = urlReference;
    try { sessionStorage.setItem('great-leraticans-reference', urlReference); } catch {}
    try { history.replaceState(null, '', window.location.pathname); } catch {}
  } else if (returnParams.has('quantity')) {
    try { sessionStorage.removeItem('great-leraticans-reference'); } catch {}
  } else {
    try { reference = sessionStorage.getItem('great-leraticans-reference'); } catch {}
  }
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
  downloadButton?.addEventListener('click', () => { if (currentOrder) downloadTickets(currentOrder); });
}




