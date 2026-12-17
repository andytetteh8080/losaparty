import { createServer } from 'node:http';
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve, dirname, sep } from 'node:path';

const root = process.cwd();
const ordersFile = join(root, 'data', 'orders.json');
const ticketPricePesewas = 10000;
const currency = 'GHS';

async function loadLocalEnv() {
  const text = await readFile(join(root, '.env'), 'utf8').catch(() => '');
  for (const line of text.split(/\r?\n/)) {
    const valueLine = line.trim();
    if (!valueLine || valueLine.startsWith('#')) continue;
    const index = valueLine.indexOf('=');
    if (index < 1) continue;
    const key = valueLine.slice(0, index).trim();
    const value = valueLine.slice(index + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
await loadLocalEnv();

const port = Number(process.env.PORT || 4173);
const publicSiteUrl = String(process.env.PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:' + port).replace(/\/+$/, '');
const contentTypes = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.png':'image/png',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.svg':'image/svg+xml',
  '.webp':'image/webp', '.ico':'image/x-icon'
};

/* Sent on every response: no referrer leakage, no clickjacking, no MIME sniffing, locked-down sources. */
const securityHeaders = {
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'SAMEORIGIN',
  'Strict-Transport-Security':'max-age=31536000; includeSubDomains',
  'Permissions-Policy':'geolocation=(), microphone=(), camera=()',
  'Content-Security-Policy':[
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "img-src 'self' data: blob: https://images.unsplash.com https://i.pinimg.com https://ghanaremembers.com https://*.paystack.co",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "script-src 'self' 'unsafe-inline' https://js.paystack.co https://*.paystack.co https://*.paystack.com https://paystack.com",
    "frame-src https://*.paystack.co https://*.paystack.com https://paystack.com",
    "connect-src 'self' https://*.paystack.co https://*.paystack.com https://paystack.com",
    "manifest-src 'self'"
  ].join('; ')
};

/* Server-side files that must never be downloadable from the public site. */
const privatePaths = new Set([
  '/server.js', '/package.json', '/package-lock.json', '/render.yaml',
  '/readme.md', '/paystack_setup.md', '/dockerfile', '/.env', '/.env.example'
]);

/* Best-effort per-client throttle so the checkout and form endpoints cannot be hammered. */
const requestLog = new Map();
/* Read the last hop of X-Forwarded-For: trusted proxies append the real client IP, so a caller
   cannot slip past the throttle by prepending spoofed addresses to the header. */
function clientAddress(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',').map(value => value.trim()).filter(Boolean);
  return forwarded.length ? forwarded[forwarded.length - 1] : (req.socket.remoteAddress || 'unknown');
}
function isRateLimited(req, bucket, limit, windowMs) {
  const key = bucket + ':' + clientAddress(req);
  const now = Date.now();
  const recent = (requestLog.get(key) || []).filter(time => now - time < windowMs);
  if (recent.length >= limit) { requestLog.set(key, recent); return true; }
  recent.push(now);
  requestLog.set(key, recent);
  if (requestLog.size > 5000) {
    for (const [entry, times] of requestLog) {
      if (!times.some(time => now - time < windowMs)) requestLog.delete(entry);
    }
  }
  return false;
}

let orderQueue = Promise.resolve();
async function readOrders() {
  try {
    const value = JSON.parse(await readFile(ordersFile, 'utf8'));
    return Array.isArray(value) ? value : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}
function updateOrders(mutator) {
  const task = orderQueue.then(async () => {
    const orders = await readOrders();
    const result = await mutator(orders);
    await mkdir(dirname(ordersFile), { recursive:true });
    await writeFile(ordersFile, JSON.stringify(orders, null, 2), 'utf8');
    return result;
  });
  orderQueue = task.catch(() => {});
  return task;
}
function sendJson(res, status, body, extraHeaders) {
  res.writeHead(status, {
    ...securityHeaders,
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(body));
}
async function readBody(req, limit = 20000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  const raw = await readBody(req);
  try { return JSON.parse(raw.toString('utf8')); }
  catch { throw new Error('Invalid JSON'); }
}
function hasPaystackSecret() {
  return /^sk_(test|live)_/.test(process.env.PAYSTACK_SECRET_KEY || '');
}
async function paystackRequest(path, method = 'GET', body) {
  if (!hasPaystackSecret()) throw new Error('Paystack is not configured');
  const response = await fetch('https://api.paystack.co' + path, {
    method,
    headers: {
      Authorization:'Bearer ' + process.env.PAYSTACK_SECRET_KEY,
      'Content-Type':'application/json'
    },
    body:body ? JSON.stringify(body) : undefined,
    signal:AbortSignal.timeout(15000)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || result.status !== true) { console.error('Paystack API rejected the request with HTTP', response.status); throw new Error('Paystack request failed'); }
  return result.data;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[character]);
}
const ticketAlphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function encodeTicketPart(bytes) {
  let value=BigInt('0x'+bytes.toString('hex'));
  let output='';
  const length=Math.ceil(bytes.length*8/5);
  for(let index=0;index<length;index++){output=ticketAlphabet[Number(value&31n)]+output;value>>=5n;}
  return output;
}
function compactTicketCode(code) {
  const raw=String(code||'').replace(/^GLR-/i,'');
  if(/^[0-9a-f]{12}$/i.test(raw)) {
    let value=BigInt('0x'+raw), output='';
    for(let index=0;index<10;index++){output=ticketAlphabet[Number(value&31n)]+output;value>>=5n;}
    return output;
  }
  return raw.toUpperCase();
}
function getPublicOrder(order) {
  return {
    paid:true,
    name:order.name,
    email:order.email,
    quantity:order.quantity,
    amountGhs:order.amountPesewas / 100,
    reference:order.reference,
    paidAt:order.paidAt,
    emailStatus:order.emailStatus || 'not_configured',
    tickets:order.tickets.map(ticket => ({ code:compactTicketCode(ticket.code) }))
  };
}
async function sendResendEmail({to, replyTo, subject, text, html, idempotencyKey}) {
  const response = await fetch('https://api.resend.com/emails', {
    method:'POST',
    headers:{
      Authorization:'Bearer ' + process.env.RESEND_API_KEY,
      'Content-Type':'application/json',
      'Idempotency-Key':idempotencyKey
    },
    body:JSON.stringify({
      from:process.env.TICKET_EMAIL_FROM,
      to:[to],
      reply_to:replyTo,
      subject,
      text,
      html
    }),
    signal:AbortSignal.timeout(15000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result?.message || result?.error?.message || result?.error || 'unknown error';
    throw new Error('Resend rejected the email (' + response.status + '): ' + detail);
  }
  return result;
}
async function sendTicketEmail(reference) {
  const reservation = await updateOrders(orders => {
    const order = orders.find(item => item.reference === reference);
    if (!order) throw new Error('Order not found');
    if (order.status !== 'paid') return { send:false, status:'unpaid' };
    if (order.emailSentAt) return { send:false, status:'sent' };
    if (!process.env.RESEND_API_KEY || !process.env.TICKET_EMAIL_FROM) {
      order.emailStatus = 'not_configured';
      return { send:false, status:'not_configured' };
    }
    const sendingAt = Date.parse(order.emailSendingAt || '');
    if (order.emailStatus === 'sending' && Number.isFinite(sendingAt) && Date.now() - sendingAt < 180000) {
      return { send:false, status:'sending' };
    }
    order.emailStatus = 'sending';
    order.emailSendingAt = new Date().toISOString();
    order.emailAttempts = Number(order.emailAttempts || 0) + 1;
    return {
      send:true,
      order:{
        name:order.name,
        email:order.email,
        quantity:order.quantity,
        amountGhs:order.amountPesewas / 100,
        reference:order.reference,
        tickets:order.tickets.map(ticket => ({ code:compactTicketCode(ticket.code) }))
      }
    };
  });
  if (!reservation.send) return reservation.status;

  const order = reservation.order;
  const safeName = escapeHtml(order.name);
  const safeReference = escapeHtml(order.reference);
  const ticketRows = order.tickets.map((ticket, index) =>
    '<tr><td style="padding:12px;border-bottom:1px solid #e8e1d2;color:#777">TICKET ' + String(index + 1).padStart(2, '0') + '</td><td style="padding:12px;border-bottom:1px solid #e8e1d2;font:700 18px monospace;color:#161612">' + escapeHtml(ticket.code) + '</td></tr>'
  ).join('');
  const textBody = [
    'Hello ' + order.name + ',',
    '',
    'Your Great Leraticans party payment is confirmed.',
    'Date: 1 January 2027',
    'Venue: To be announced',
    'Tickets: ' + order.quantity,
    'Total paid: GHS ' + order.amountGhs.toFixed(2),
    'Payment reference: ' + order.reference,
    '',
    'Your ticket codes:',
    ...order.tickets.map((ticket, index) => (index + 1) + '. ' + ticket.code),
    '',
    'Keep this email and present one code per ticket at the party.'
  ].join('\n');
  const htmlBody = '<!doctype html><html><body style="margin:0;background:#f4f0e6;font-family:Arial,sans-serif;color:#171612"><main style="max-width:600px;margin:24px auto;padding:32px;background:#fffaf0;border-radius:16px"><p style="font-size:11px;font-weight:bold;letter-spacing:.14em;color:#967521">GREAT LERATICANS PARTY TICKETS</p><h1 style="font-size:32px;margin:18px 0 8px">You are on the list, ' + safeName + '.</h1><p>Your payment is confirmed. Keep these ticket codes and show one at the entrance for each guest.</p><div style="margin:24px 0;padding:16px;background:#f4e8c7;border-radius:10px"><strong>1 January 2027</strong><br>Venue to be announced<br>' + order.quantity + ' ticket(s) - GHS ' + order.amountGhs.toFixed(2) + '</div><table style="width:100%;border-collapse:collapse">' + ticketRows + '</table><p style="margin-top:24px;color:#777;font-size:12px">Payment reference: ' + safeReference + '</p><p style="color:#777;font-size:12px">Questions? Reply to this email or contact infoleratoparty@gmail.com.</p></main></body></html>';

  try {
    const result = await sendResendEmail({
      to:order.email,
      replyTo:process.env.TICKET_EMAIL_REPLY_TO || 'infoleratoparty@gmail.com',
      subject:'Your Great Leraticans party tickets',
      text:textBody,
      html:htmlBody,
      idempotencyKey:'great-leraticans-ticket-confirmation/' + reference
    });
    await updateOrders(orders => {
      const saved = orders.find(item => item.reference === reference);
      if (!saved) throw new Error('Order not found');
      saved.emailStatus = 'sent';
      saved.emailSentAt = new Date().toISOString();
      saved.resendEmailId = String(result.id || '');
      delete saved.emailSendingAt;
      delete saved.emailError;
    });
    return 'sent';
  } catch (error) {
    await updateOrders(orders => {
      const saved = orders.find(item => item.reference === reference);
      if (!saved) return;
      saved.emailStatus = 'failed';
      saved.emailError = String(error.message || 'Email send failed').slice(0, 240);
      saved.emailFailedAt = new Date().toISOString();
      delete saved.emailSendingAt;
    }).catch(() => {});
    console.error('Ticket confirmation email failed:', error.message);
    return 'failed';
  }
}
async function verifyAndIssue(reference) {
  const initial = (await readOrders()).find(order => order.reference === reference);
  if (!initial) throw new Error('Order not found');

  if (initial.status !== 'paid') {
    const payment = await paystackRequest('/transaction/verify/' + encodeURIComponent(reference));
    if (payment.reference !== reference) throw new Error('Payment reference mismatch');
    if (payment.status !== 'success') return { paid:false, status:payment.status || 'pending' };
    if (payment.currency !== currency || payment.amount !== initial.amountPesewas) throw new Error('Payment amount mismatch');
    const paidEmail = String(payment.customer?.email || '').trim().toLowerCase();
    if (paidEmail && paidEmail !== initial.email) throw new Error('Payment email mismatch');

    await updateOrders(orders => {
      const order = orders.find(item => item.reference === reference);
      if (!order) throw new Error('Order not found');
      if (order.status !== 'paid') {
        order.status = 'paid';
        order.paidAt = payment.paid_at || new Date().toISOString();
        order.tickets = Array.from({ length:order.quantity }, () => ({
          code:'GLR-' + encodeTicketPart(randomBytes(5))
        }));
        order.emailStatus = 'pending';
      }
    });
  }

  await sendTicketEmail(reference);
  const finalOrder = (await readOrders()).find(order => order.reference === reference);
  if (!finalOrder) throw new Error('Order not found');
  return getPublicOrder(finalOrder);
}
function matchesHexSignature(expected, signature) {
  if (!/^[0-9a-f]{128}$/i.test(signature || '')) return false;
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && timingSafeEqual(expected, received);
}
function validPaystackWebhook(req, raw) {
  const signingSecret = process.env.PAYSTACK_WEBHOOK_SECRET || '';
  const signedHeader = req.headers['paystack-signature'];
  if (signingSecret && typeof signedHeader === 'string') {
    const fields = signedHeader.split(',').map(value => value.trim());
    const timeText = (fields.find(value => value.startsWith('t=')) || '').slice(2);
    const timestamp = Number(timeText);
    if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
    const candidates = fields.filter(value => value.startsWith('v1=')).map(value => value.slice(3).split(':').at(-1));
    const expected = createHmac('sha512', signingSecret).update(String(timestamp) + '.').update(raw).digest();
    return candidates.some(value => matchesHexSignature(expected, value));
  }
  const legacy = req.headers['x-paystack-signature'];
  const secretKey = process.env.PAYSTACK_SECRET_KEY || '';
  if (secretKey && typeof legacy === 'string') {
    return matchesHexSignature(createHmac('sha512', secretKey).update(raw).digest(), legacy);
  }
  return false;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/reunion-interest' && req.method === 'POST') {
      if (isRateLimited(req, 'interest', 8, 600000)) {
        return sendJson(res, 429, { error:'Too many submissions from this device. Please try again later.' }, { 'Retry-After':'600' });
      }
      if (!process.env.RESEND_API_KEY || !process.env.TICKET_EMAIL_FROM) {
        return sendJson(res, 503, { error:'Form email is not configured yet.' });
      }
      const body = await readJson(req);
      const name = String(body.name || '').trim().replace(/\s+/g, ' ');
      const year = String(body.year || '').trim().slice(0, 60);
      const email = String(body.email || '').trim().toLowerCase();
      const interests = new Set(['Attend the reunion', 'Support the fundraiser', 'Volunteer', 'Host an activity', 'Share an idea']);
      const interest = String(body.interest || '').trim();
      const submissionId = String(body.submissionId || '');
      if (name.length < 2 || name.length > 100) return sendJson(res, 400, { error:'Enter your name.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return sendJson(res, 400, { error:'Enter a valid email address.' });
      if (!interests.has(interest)) return sendJson(res, 400, { error:'Choose how you would like to take part.' });
      const safeName = escapeHtml(name);
      const safeYear = escapeHtml(year || 'Not provided');
      const safeInterest = escapeHtml(interest);
      const safeEmail = escapeHtml(email);
      const safeId = /^[A-Za-z0-9-]{12,80}$/.test(submissionId) ? submissionId : randomBytes(16).toString('hex');
      const adminEmail = process.env.FORM_NOTIFICATION_EMAIL || 'infoleratoparty@gmail.com';
      let confirmationSent = false;
      try {
        const adminResult = await sendResendEmail({
          to:adminEmail,
          replyTo:email,
          subject:'New Great Leraticans reunion interest',
          text:['New reunion interest form submission','Name: ' + name,'Year / class: ' + (year || 'Not provided'),'Email: ' + email,'Interested in: ' + interest].join('\n'),
          html:'<main style="font:16px Arial,sans-serif;color:#171612"><p>NEW GREAT LERATICANS REUNION INTEREST</p><h1>' + safeName + '</h1><p><b>Year / class:</b> ' + safeYear + '</p><p><b>Email:</b> ' + safeEmail + '</p><p><b>Interested in:</b> ' + safeInterest + '</p></main>',
          idempotencyKey:'great-leraticans-interest-admin/' + safeId
        });
        console.log('Reunion interest email accepted by Resend for ' + adminEmail + ' (id ' + (adminResult?.id || 'n/a') + ')');
      } catch (error) {
        console.error('Reunion interest admin email to ' + adminEmail + ' failed:', error.message);
      }
      try {
        await sendResendEmail({
          to:email,
          replyTo:adminEmail,
          subject:'We received your Great Leraticans reunion interest',
          text:'Hello ' + name + ',\n\nThanks for raising your hand. We received your interest in: ' + interest + '. We will share reunion updates when details are ready.\n\nGreat Leraticans',
          html:'<main style="font:16px Arial,sans-serif;color:#171612"><p>GREAT LERATICANS</p><h1>Thanks for raising your hand, ' + safeName + '.</h1><p>We received your interest in <b>' + safeInterest + '</b>. We will share reunion updates when details are ready.</p></main>',
          idempotencyKey:'great-leraticans-interest-confirmation/' + safeId
        });
        confirmationSent = true;
      } catch (error) {
        console.error('Reunion interest confirmation email to ' + email + ' failed:', error.message);
      }
      return sendJson(res, 200, { submitted:true, confirmationSent });
    }
    if (url.pathname === '/api/paystack/initialize' && req.method === 'POST') {
      if (isRateLimited(req, 'initialize', 15, 600000)) {
        return sendJson(res, 429, { error:'Too many checkout attempts from this device. Please wait a few minutes and try again.' }, { 'Retry-After':'600' });
      }
      if (!hasPaystackSecret()) return sendJson(res, 503, { error:'Paystack checkout needs a server secret key.' });
      const body = await readJson(req);
      const name = String(body.name || '').trim().replace(/\s+/g, ' ');
      const email = String(body.email || '').trim().toLowerCase();
      const quantity = Number(body.quantity);
      if (name.length < 2 || name.length > 100) return sendJson(res, 400, { error:'Enter your full name.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return sendJson(res, 400, { error:'Enter a valid email address.' });
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) return sendJson(res, 400, { error:'Choose between 1 and 10 tickets.' });

      const reference = 'GLR-' + Date.now() + '-' + randomBytes(8).toString('hex');
      const amountPesewas = ticketPricePesewas * quantity;
      const payment = await paystackRequest('/transaction/initialize', 'POST', {
        email,
        amount:amountPesewas,
        currency,
        reference,
        callback_url:publicSiteUrl + '/checkout-details.html',
        metadata:JSON.stringify({
          event:'Great Leraticans Party',
          name,
          quantity,
          unit_price_ghs:100
        })
      });
      if (!payment.access_code || !payment.authorization_url || !payment.authorization_url.startsWith('https://checkout.paystack.com/')) {
        throw new Error('Invalid Paystack checkout response');
      }
      await updateOrders(orders => {
        orders.push({
          reference, name, email, quantity, amountPesewas,
          status:'pending', createdAt:new Date().toISOString(), tickets:[]
        });
      });
      return sendJson(res, 200, { accessCode:payment.access_code, authorizationUrl:payment.authorization_url, reference });
    }

    if (url.pathname === '/api/paystack/verify' && req.method === 'GET') {
      if (!hasPaystackSecret()) return sendJson(res, 503, { error:'Paystack checkout needs a server secret key.' });
      const reference = String(url.searchParams.get('reference') || '');
      if (!/^[A-Za-z0-9.=-]{8,100}$/.test(reference)) return sendJson(res, 400, { error:'Invalid payment reference.' });
      return sendJson(res, 200, await verifyAndIssue(reference));
    }

    if (url.pathname === '/api/paystack/webhook' && req.method === 'POST') {
      const raw = await readBody(req, 1024 * 1024);
      if (!validPaystackWebhook(req, raw)) return sendJson(res, 401, { error:'Invalid webhook signature.' });
      let event;
      try { event = JSON.parse(raw.toString('utf8')); }
      catch { return sendJson(res, 400, { error:'Invalid webhook payload.' }); }
      sendJson(res, 200, { received:true });
      if (event.event === 'charge.success' && event.data?.reference) {
        verifyAndIssue(String(event.data.reference)).catch(error => console.error('Paystack fulfillment failed:', error.message));
      }
      return;
    }

    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error:'API route not found.' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error:'Method not allowed.' });
    let pathname = decodeURIComponent(url.pathname);
    const lowered = pathname.toLowerCase();
    if (lowered.startsWith('/.') || lowered.startsWith('/data/') || privatePaths.has(lowered)) {
      res.writeHead(404, { ...securityHeaders, 'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store' });
      return res.end('Not found');
    }
    if (pathname === '/') pathname = '/index.html';
    const extension = extname(pathname).toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(contentTypes, extension)) {
      res.writeHead(404, { ...securityHeaders, 'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store' });
      return res.end('Not found');
    }
    const file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) throw new Error('Invalid path');
    const body = await readFile(file);
    res.writeHead(200, {
      ...securityHeaders,
      'Content-Type':contentTypes[extension],
      'Cache-Control':extension === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    if (req.method === 'HEAD') return res.end();
    res.end(body);
  } catch (error) {
    const status = error.message === 'Order not found' ? 404 : error.message === 'Request body too large' ? 413 : 500;
    if (url.pathname.startsWith('/api/')) {
      console.error('API request failed:', url.pathname, error.message);
      const message = status === 404 ? 'Payment order not found.' : status === 413 ? 'Request is too large.' : 'Unable to complete this request right now.';
      return sendJson(res, status, { error:message });
    }
    res.writeHead(404, { ...securityHeaders, 'Content-Type':'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});
server.listen(port, () => console.log('Great Leraticans server listening at ' + publicSiteUrl));








