# Paystack checkout and ticket email setup

## Paystack checkout

1. Add your Paystack test secret to local .env as PAYSTACK_SECRET_KEY=sk_test_.... For deployment, store it as a Render environment secret. Never put it in browser code or commit it.
2. Run the site and use a test transaction first. The server verifies the Paystack reference, status, currency and exact amount before issuing unique ticket codes.
3. Before real sales, use your activated Paystack account's live key in Render. Configure the webhook URL as https://YOUR-RENDER-SERVICE.onrender.com/api/paystack/webhook and set PAYSTACK_WEBHOOK_SECRET in Render.

## Email ticket confirmations

The server sends a transactional confirmation through Resend only after Paystack confirms a successful payment. The message includes the party date, venue status, order reference, amount and unique ticket codes. Email retries use a stable idempotency key so a repeated callback does not normally send duplicate confirmations.

1. Create a Resend API key and add it locally to .env as RESEND_API_KEY=re_.... Do not paste the key into chat or browser code.
2. Set TICKET_EMAIL_FROM to a sender address on a domain verified in Resend, for example Great Leraticans <tickets@your-verified-domain.com>. Gmail addresses cannot be used as the sender. Set TICKET_EMAIL_REPLY_TO=infoleratoparty@gmail.com and FORM_NOTIFICATION_EMAIL=infoleratoparty@gmail.com.
3. Add the same values to the Render environment. Verify the sender domain in Resend before sending to buyers. Resend's onboarding sender is suitable for initial tests, but production mail should use your verified domain.
4. The reunion interest form emails the submitted details to FORM_NOTIFICATION_EMAIL and sends an acknowledgement to the person who submitted the form. After a paid checkout, the buyer sees ticket codes on the return page and receives them at the email address entered during checkout. If email is unavailable, paid tickets are still issued and the page offers the codes to print; refreshing the confirmation page retries a failed email.

The project uses a 1 GB persistent disk for order records. Keep the Render disk mounted at /opt/render/project/src/data.


