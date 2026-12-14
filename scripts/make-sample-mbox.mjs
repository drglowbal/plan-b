// Writes a synthetic Takeout-style mbox for testing and for the "try a sample" button.
// Usage: node scripts/make-sample-mbox.mjs <out-file> [messageCount]
import { writeFileSync } from 'node:fs';

const out = process.argv[2] ?? 'public/sample-inbox.txt';
const count = Number(process.argv[3] ?? 1500);
let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const senders = [
  ['Amazon.in', 'auto-confirm@amazon.in', ['Your Amazon.in order #403-1234567 has been placed', 'Your package was delivered', 'Amazon password assistance']],
  ['HDFC Bank', 'alerts@hdfcbank.net', ['Alert : Update on your HDFC Bank Credit Card', 'You have done a UPI txn. Check details!', 'Your e-statement for November']],
  ['PayPal', 'service@paypal.com', ['Receipt for your payment to Example Store', 'New login to your PayPal account', 'Confirm your email address']],
  ['GitHub', 'noreply@github.com', ['[GitHub] A new SSH authentication public key was added', '[GitHub] Please verify your device', '[GitHub] Sudo email verification code']],
  ['Netflix', 'info@mailer.netflix.com', ['Your Netflix membership will renew soon', 'A new device is using your account', 'Netflix: New sign-in to your account']],
  ['LinkedIn', 'security-noreply@linkedin.com', ['Here is your LinkedIn verification code', 'You have a new sign-in from Chrome on Mac', 'Your password was successfully reset']],
  ['Zerodha', 'no-reply@zerodha.net', ['Welcome to Zerodha', 'Contract Note for 12-Mar', 'Kite login from a new device']],
  ['Swiggy', 'noreply@swiggy.in', ['Your Swiggy order summary', 'Your Swiggy order was delivered']],
  ['DigiLocker', 'noreply@digilocker.gov.in', ['Verify your email address for DigiLocker']],
  ['Stripe', 'notifications@stripe.com', ['Your Stripe account is ready', 'New login to your Stripe account from Mumbai']],
  ['Cloudflare', 'noreply@notify.cloudflare.com', ['[Cloudflare] Email address verification', 'Your domain example.in is now active on Cloudflare']],
  ['Little Tea Shop', 'hello@littleteashop.example', ['Welcome to Little Tea Shop!', 'Your order receipt #1042']],
  ['Acme CRM', 'no-reply@acmecrm.example', ['Confirm your email to activate your Acme CRM account', 'Your trial ends in 3 days']],
  ['Old Forum', 'admin@oldforum.example', ['Reset your password', 'Welcome to Old Forum']],
  ['Google', 'no-reply@accounts.google.com', ['Notion was granted access to your Google Account', 'Canva was granted access to your Google Account', 'Fancy Notes App was granted access to your Google Account', 'Security alert']],
  ['Friend', 'rahul.friend@gmail.com', ['Dinner on Saturday?', 'Photos from the trip']],
  ['=?UTF-8?B?U3BvdGlmeQ==?=', 'no-reply@spotify.com', ['=?UTF-8?B?V2VsY29tZSB0byBTcG90aWZ5IFByZW1pdW0=?=', 'Your Spotify Premium receipt']],
  ['Deals Daily', 'deals@dealsdaily.example', ['50% OFF everything today only', 'Flash sale']],
  ['Scammer', 'win@lottery.example', ['You won a prize, verify your account now']],
];

let mbox = '';
for (let i = 0; i < count; i++) {
  const [name, email, subjects] = pick(senders);
  const y = 2016 + Math.floor(rnd() * 11);
  const mi = Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
  const date = new Date(Date.UTC(Math.min(y, 2026), mi, d, Math.floor(rnd() * 24), 5, 9));
  const asctime = `${days[date.getUTCDay() === 0 ? 6 : date.getUTCDay() - 1]} ${mons[date.getUTCMonth()]} ${String(date.getUTCDate()).padStart(2, '0')} 10:20:30 +0000 ${date.getUTCFullYear()}`;
  let labels = pick(['Inbox,Category Updates', 'Inbox,Opened', 'Archived', 'Inbox,Important,Category Updates', 'Opened,Category Personal']);
  if (email.includes('lottery')) labels = 'Spam';
  if (email.includes('dealsdaily')) labels = 'Inbox,Category Promotions';
  if (i % 97 === 0) labels = 'Trash';
  if (i % 131 === 0) labels = 'Sent';
  mbox += `From 17${String(i).padStart(10, '0')}@xxx ${asctime}\r\n`;
  mbox += `X-GM-THRID: ${1700000000000 + i}\r\nX-Gmail-Labels: ${labels}\r\nDelivered-To: someone@gmail.com\r\n`;
  mbox += `Received: by 2002:a05:1234 with SMTP id abc;\r\n        ${date.toUTCString()}\r\n`;
  mbox += `From: ${name} <${email}>\r\nTo: someone@gmail.com\r\nSubject: ${pick(subjects)}\r\nDate: ${date.toUTCString()}\r\n`;
  mbox += `MIME-Version: 1.0\r\nContent-Type: text/plain; charset="UTF-8"\r\n\r\n`;
  mbox += `Hello,\r\n\r\nThis is a synthetic message for testing.\r\n>From the team, thanks.\r\nFrom here on, this body line starts with From but is not a separator.\r\n\r\n`;
}
writeFileSync(out, mbox);
console.log(`wrote ${count} messages, ${(mbox.length / 1024).toFixed(0)} KB to ${out}`);
