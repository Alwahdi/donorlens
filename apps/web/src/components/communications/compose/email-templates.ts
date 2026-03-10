import type { EmailTemplateCategory } from '@dl/api';

export interface StarterTemplate {
  id: string;
  name: string;
  description: string;
  category: EmailTemplateCategory;
  subject: string;
  htmlContent: string;
  thumbnail:
    | 'newsletter'
    | 'fundraising'
    | 'event'
    | 'receipt'
    | 'onboarding'
    | 'follow-up'
    | 'announcement'
    | 'general';
}

// Shared inline styles (email clients don't support <style> blocks reliably)
const WRAPPER = `style="max-width:600px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1a1a1a;line-height:1.6"`;
const HEADER_BAR = (bg: string) =>
  `style="background:${bg};padding:32px 40px;text-align:center;border-radius:8px 8px 0 0"`;
const BODY_BLOCK = `style="padding:32px 40px;background:#ffffff"`;
const FOOTER_BLOCK = `style="padding:24px 40px;background:#f9fafb;text-align:center;font-size:12px;color:#6b7280;border-radius:0 0 8px 8px"`;
const BTN = (bg: string) =>
  `style="display:inline-block;padding:12px 28px;background:${bg};color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px"`;
const DIVIDER = `<tr><td style="padding:16px 0"><hr style="border:none;border-top:1px solid #e5e7eb;margin:0"></td></tr>`;
const SPACER = (h = 16) => `<tr><td style="height:${h}px"></td></tr>`;

function wrap(header: string, body: string, footer?: string): string {
  return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f4f6;padding:32px 16px">
  <tr><td align="center">
    <table cellpadding="0" cellspacing="0" border="0" ${WRAPPER}>
      <tr><td ${header}></td></tr>
      <tr><td ${BODY_BLOCK}>${body}</td></tr>
      <tr><td ${FOOTER_BLOCK}>${footer ?? defaultFooter()}</td></tr>
    </table>
  </td></tr>
</table>`;
}

function defaultFooter(): string {
  return `<p style="margin:0 0 8px">{orgName}</p>
<p style="margin:0;font-size:11px;color:#9ca3af">You're receiving this because you're a supporter of {orgName}.<br>
<a href="#" style="color:#6b7280;text-decoration:underline">Unsubscribe</a> · <a href="#" style="color:#6b7280;text-decoration:underline">Manage preferences</a></p>`;
}

// ---------------------------------------------------------------------------
// NEWSLETTER
// ---------------------------------------------------------------------------

const NEWSLETTER_MONTHLY: StarterTemplate = {
  id: 'starter-newsletter-monthly',
  name: 'Monthly Newsletter',
  description: 'Clean monthly update with hero, stories, and CTA',
  category: 'newsletter',
  subject: 'Your {orgName} Monthly Update',
  thumbnail: 'newsletter',
  htmlContent: wrap(
    HEADER_BAR('#1e40af'),
    `<h1 style="color:#1e40af;font-size:13px;text-transform:uppercase;letter-spacing:1px;margin:0">Monthly Update</h1>` +
      `<img src="https://placehold.co/600x240/e0e7ff/1e40af?text=Featured+Story" alt="Featured" style="width:100%;border-radius:6px;margin:24px 0 16px">`,
    `<h1 style="font-size:22px;font-weight:700;margin:0 0 8px">Hi {firstName},</h1>
<p style="margin:0 0 16px;color:#374151">Here's what happened this month and how your support is making a difference.</p>

<h2 style="font-size:16px;font-weight:600;color:#1e40af;margin:24px 0 8px">Highlight of the Month</h2>
<p style="margin:0 0 16px;color:#374151">Share your biggest win, milestone, or story here. Keep it personal and impact-focused — donors love seeing exactly how their contributions make a difference.</p>

<h2 style="font-size:16px;font-weight:600;color:#1e40af;margin:24px 0 8px">By the Numbers</h2>
<table cellpadding="0" cellspacing="0" border="0" width="100%">
  <tr>
    <td style="padding:12px;background:#eff6ff;border-radius:6px;text-align:center;width:33%">
      <p style="margin:0;font-size:24px;font-weight:700;color:#1e40af">150</p>
      <p style="margin:4px 0 0;font-size:12px;color:#6b7280">Donors</p>
    </td>
    <td style="width:12px"></td>
    <td style="padding:12px;background:#eff6ff;border-radius:6px;text-align:center;width:33%">
      <p style="margin:0;font-size:24px;font-weight:700;color:#1e40af">$12,400</p>
      <p style="margin:4px 0 0;font-size:12px;color:#6b7280">Raised</p>
    </td>
    <td style="width:12px"></td>
    <td style="padding:12px;background:#eff6ff;border-radius:6px;text-align:center;width:33%">
      <p style="margin:0;font-size:24px;font-weight:700;color:#1e40af">3</p>
      <p style="margin:4px 0 0;font-size:12px;color:#6b7280">Events</p>
    </td>
  </tr>
</table>

<h2 style="font-size:16px;font-weight:600;color:#1e40af;margin:24px 0 8px">What's Coming Up</h2>
<p style="margin:0 0 20px;color:#374151">Preview upcoming events, campaigns, or initiatives here.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#1e40af')}>Read More on Our Blog</a>
</p>`
  ),
};

const NEWSLETTER_MINIMAL: StarterTemplate = {
  id: 'starter-newsletter-minimal',
  name: 'Minimal Newsletter',
  description: 'Simple, text-focused newsletter with a clean layout',
  category: 'newsletter',
  subject: 'News from {orgName}',
  thumbnail: 'newsletter',
  htmlContent: wrap(
    HEADER_BAR('#111827'),
    `<h1 style="color:#ffffff;font-size:20px;font-weight:700;margin:0">{orgName}</h1>
<p style="color:#d1d5db;font-size:13px;margin:8px 0 0">Newsletter</p>`,
    `<h2 style="font-size:18px;font-weight:700;margin:0 0 12px">Hello {firstName},</h2>
<p style="margin:0 0 16px;color:#374151">A brief, personal update for you.</p>

${DIVIDER.replace('<tr><td', '<tr><td')}

<h3 style="font-size:15px;font-weight:600;margin:20px 0 8px">Section One</h3>
<p style="margin:0 0 12px;color:#374151">Write about your first topic here. Keep paragraphs short and scannable.</p>

<h3 style="font-size:15px;font-weight:600;margin:20px 0 8px">Section Two</h3>
<p style="margin:0 0 12px;color:#374151">Share another update, story, or piece of news.</p>

<h3 style="font-size:15px;font-weight:600;margin:20px 0 8px">Section Three</h3>
<p style="margin:0 0 20px;color:#374151">Wrap up with a forward-looking note or call to action.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#111827')}>Visit Our Website</a>
</p>`
  ),
};

// ---------------------------------------------------------------------------
// FUNDRAISING
// ---------------------------------------------------------------------------

const FUNDRAISING_APPEAL: StarterTemplate = {
  id: 'starter-fundraising-appeal',
  name: 'Donation Appeal',
  description: 'Compelling donation ask with impact metrics and progress bar',
  category: 'fundraising',
  subject: 'You can change a life today, {firstName}',
  thumbnail: 'fundraising',
  htmlContent: wrap(
    HEADER_BAR('#059669'),
    `<h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0">Make a Difference Today</h1>
<p style="color:#d1fae5;font-size:14px;margin:8px 0 0">Your gift goes further than you think</p>`,
    `<h2 style="font-size:18px;font-weight:700;margin:0 0 12px">Dear {firstName},</h2>
<p style="margin:0 0 16px;color:#374151">Every day, families in our community face challenges they can't overcome alone. <strong>Your generosity changes that.</strong></p>

<p style="margin:0 0 20px;color:#374151">This year, thanks to supporters like you, we've been able to serve over 1,200 individuals. But the need is growing — and we need your help to reach our goal.</p>

<!-- Progress bar -->
<div style="background:#e5e7eb;border-radius:99px;height:12px;overflow:hidden;margin:0 0 8px">
  <div style="background:#059669;height:100%;width:65%;border-radius:99px"></div>
</div>
<p style="margin:0 0 24px;font-size:13px;color:#6b7280;text-align:center"><strong style="color:#059669">$32,500</strong> raised of $50,000 goal</p>

<h3 style="font-size:15px;font-weight:600;margin:0 0 12px">Your Impact</h3>
<table cellpadding="0" cellspacing="0" border="0" width="100%">
  <tr>
    <td style="padding:16px;background:#ecfdf5;border-radius:6px;text-align:center" width="33%">
      <p style="margin:0;font-size:20px;font-weight:700;color:#059669">$25</p>
      <p style="margin:4px 0 0;font-size:11px;color:#6b7280">Feeds a family<br>for a week</p>
    </td>
    <td width="12"></td>
    <td style="padding:16px;background:#ecfdf5;border-radius:6px;text-align:center" width="33%">
      <p style="margin:0;font-size:20px;font-weight:700;color:#059669">$50</p>
      <p style="margin:4px 0 0;font-size:11px;color:#6b7280">Provides school<br>supplies</p>
    </td>
    <td width="12"></td>
    <td style="padding:16px;background:#ecfdf5;border-radius:6px;text-align:center" width="33%">
      <p style="margin:0;font-size:20px;font-weight:700;color:#059669">$100</p>
      <p style="margin:4px 0 0;font-size:11px;color:#6b7280">Covers one month<br>of housing</p>
    </td>
  </tr>
</table>

<p style="text-align:center;margin:28px 0 0">
  <a href="#" ${BTN('#059669')}>Donate Now</a>
</p>
<p style="text-align:center;margin:12px 0 0;font-size:12px;color:#9ca3af">Every dollar makes a difference. Gifts are tax-deductible.</p>`
  ),
};

const FUNDRAISING_THANKYOU: StarterTemplate = {
  id: 'starter-fundraising-thankyou',
  name: 'Donor Thank You',
  description: 'Warm thank-you letter with impact summary',
  category: 'fundraising',
  subject: 'Thank you for your generous gift, {firstName}!',
  thumbnail: 'fundraising',
  htmlContent: wrap(
    HEADER_BAR('#7c3aed'),
    `<h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0">Thank You!</h1>
<p style="color:#e9d5ff;font-size:14px;margin:8px 0 0">Your generosity is making a real difference</p>`,
    `<h2 style="font-size:18px;font-weight:700;margin:0 0 12px">Dear {firstName},</h2>
<p style="margin:0 0 16px;color:#374151">We're deeply grateful for your gift of <strong>{lastGiftAmount}</strong>. Your support on {lastGiftDate} means the world to our community.</p>

<div style="background:#f5f3ff;border-left:4px solid #7c3aed;padding:16px 20px;border-radius:0 6px 6px 0;margin:20px 0">
  <p style="margin:0;font-size:14px;color:#4c1d95;font-style:italic">"Because of donors like {firstName}, we were able to serve 300 more families this quarter than last."</p>
  <p style="margin:8px 0 0;font-size:12px;color:#6b7280">— Executive Director</p>
</div>

<p style="margin:16px 0;color:#374151">Here's what your support has helped accomplish this year:</p>
<ul style="padding-left:20px;margin:0 0 20px;color:#374151">
  <li style="margin-bottom:8px">Provided meals to 500+ individuals</li>
  <li style="margin-bottom:8px">Funded scholarships for 12 students</li>
  <li style="margin-bottom:8px">Expanded our community programs by 40%</li>
</ul>

<p style="margin:0 0 20px;color:#374151">Your total giving of <strong>{totalGiven}</strong> has been instrumental in our mission. We couldn't do this without you.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#7c3aed')}>See Your Impact</a>
</p>`
  ),
};

const FUNDRAISING_YEAR_END: StarterTemplate = {
  id: 'starter-fundraising-yearend',
  name: 'Year-End Appeal',
  description: 'End-of-year giving campaign with urgency and tax-deduction reminder',
  category: 'fundraising',
  subject: 'Last chance to make a tax-deductible gift this year',
  thumbnail: 'fundraising',
  htmlContent: wrap(
    HEADER_BAR('#b91c1c'),
    `<h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0">Year-End Giving</h1>
<p style="color:#fecaca;font-size:14px;margin:8px 0 0">Make your gift before December 31</p>`,
    `<h2 style="font-size:18px;font-weight:700;margin:0 0 12px">Hi {firstName},</h2>
<p style="margin:0 0 16px;color:#374151">As the year comes to a close, we're reaching out with an important reminder: <strong>your year-end gift can still be tax-deductible</strong> if made by December 31.</p>

<div style="background:#fef2f2;border:1px solid #fecaca;padding:16px 20px;border-radius:6px;margin:20px 0;text-align:center">
  <p style="margin:0;font-size:13px;color:#991b1b;font-weight:600">Only a few days left to make your year-end gift!</p>
</div>

<p style="margin:0 0 16px;color:#374151">This year, your support helped us:</p>
<ul style="padding-left:20px;margin:0 0 20px;color:#374151">
  <li style="margin-bottom:8px">Reach 2,000+ community members</li>
  <li style="margin-bottom:8px">Launch 3 new programs</li>
  <li style="margin-bottom:8px">Achieve our highest volunteer participation ever</li>
</ul>

<p style="margin:0 0 20px;color:#374151">Help us close out the year strong and set up 2025 for even greater impact.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#b91c1c')}>Give Before Year-End</a>
</p>
<p style="text-align:center;margin:12px 0 0;font-size:12px;color:#9ca3af">All gifts are tax-deductible. You'll receive a receipt for your records.</p>`
  ),
};

// ---------------------------------------------------------------------------
// EVENT
// ---------------------------------------------------------------------------

const EVENT_INVITATION: StarterTemplate = {
  id: 'starter-event-invitation',
  name: 'Event Invitation',
  description: 'Formal event invite with date, venue, and RSVP button',
  category: 'event',
  subject: "You're invited: {orgName} Annual Gala",
  thumbnail: 'event',
  htmlContent: wrap(
    HEADER_BAR('#7c3aed'),
    `<p style="color:#e9d5ff;font-size:12px;text-transform:uppercase;letter-spacing:1.5px;margin:0 0 8px">You're Invited</p>
<h1 style="color:#ffffff;font-size:24px;font-weight:700;margin:0">Annual Gala 2025</h1>`,
    `<p style="margin:0 0 16px;color:#374151">Dear {firstName},</p>
<p style="margin:0 0 20px;color:#374151">We would be honored to have you join us for an evening of celebration, connection, and inspiration.</p>

<table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f5f3ff;border-radius:8px;overflow:hidden">
  <tr>
    <td style="padding:24px 28px">
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td style="padding:0 0 12px">
            <p style="margin:0;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#7c3aed;font-weight:600">Date & Time</p>
            <p style="margin:4px 0 0;font-size:14px;color:#1a1a1a;font-weight:500">Saturday, March 15, 2025 at 6:00 PM</p>
          </td>
        </tr>
        <tr>
          <td style="padding:0 0 12px">
            <p style="margin:0;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#7c3aed;font-weight:600">Location</p>
            <p style="margin:4px 0 0;font-size:14px;color:#1a1a1a;font-weight:500">Grand Ballroom, 123 Main Street</p>
          </td>
        </tr>
        <tr>
          <td style="padding:0">
            <p style="margin:0;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#7c3aed;font-weight:600">Dress Code</p>
            <p style="margin:4px 0 0;font-size:14px;color:#1a1a1a;font-weight:500">Cocktail Attire</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<h3 style="font-size:15px;font-weight:600;margin:24px 0 8px">The Evening Includes</h3>
<ul style="padding-left:20px;margin:0 0 20px;color:#374151">
  <li style="margin-bottom:6px">Cocktail reception and dinner</li>
  <li style="margin-bottom:6px">Keynote speaker</li>
  <li style="margin-bottom:6px">Silent auction with exclusive items</li>
  <li style="margin-bottom:6px">Live entertainment</li>
</ul>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#7c3aed')}>RSVP Now</a>
</p>
<p style="text-align:center;margin:12px 0 0;font-size:12px;color:#9ca3af">Please RSVP by March 1. Seating is limited.</p>`
  ),
};

const EVENT_REMINDER: StarterTemplate = {
  id: 'starter-event-reminder',
  name: 'Event Reminder',
  description: 'Friendly reminder email sent before an upcoming event',
  category: 'event',
  subject: 'Reminder: Our event is this week!',
  thumbnail: 'event',
  htmlContent: wrap(
    HEADER_BAR('#0891b2'),
    `<h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0">See You Soon!</h1>
<p style="color:#cffafe;font-size:14px;margin:8px 0 0">A quick reminder about our upcoming event</p>`,
    `<p style="margin:0 0 12px;color:#374151">Hi {firstName},</p>
<p style="margin:0 0 20px;color:#374151">Just a friendly reminder that our event is coming up soon. We can't wait to see you there!</p>

<div style="background:#ecfeff;border:1px solid #a5f3fc;padding:20px 24px;border-radius:8px;margin:0 0 20px">
  <p style="margin:0 0 8px;font-weight:600;color:#0e7490">Event Details</p>
  <p style="margin:0 0 4px;color:#374151"><strong>When:</strong> Saturday, March 15 at 6:00 PM</p>
  <p style="margin:0 0 4px;color:#374151"><strong>Where:</strong> Grand Ballroom, 123 Main Street</p>
  <p style="margin:0;color:#374151"><strong>What to bring:</strong> Your ticket confirmation and a smile</p>
</div>

<h3 style="font-size:15px;font-weight:600;margin:0 0 8px">A Few Things to Know</h3>
<ul style="padding-left:20px;margin:0 0 20px;color:#374151">
  <li style="margin-bottom:6px">Doors open at 5:30 PM</li>
  <li style="margin-bottom:6px">Parking is available on-site</li>
  <li style="margin-bottom:6px">Contact us if you need to update your RSVP</li>
</ul>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#0891b2')}>View Event Details</a>
</p>`
  ),
};

// ---------------------------------------------------------------------------
// RECEIPT
// ---------------------------------------------------------------------------

const RECEIPT_DONATION: StarterTemplate = {
  id: 'starter-receipt-donation',
  name: 'Donation Receipt',
  description: 'Official tax-deductible donation receipt',
  category: 'receipt',
  subject: 'Your donation receipt from {orgName}',
  thumbnail: 'receipt',
  htmlContent: wrap(
    HEADER_BAR('#16a34a'),
    `<h1 style="color:#ffffff;font-size:20px;font-weight:700;margin:0">Donation Receipt</h1>
<p style="color:#bbf7d0;font-size:13px;margin:8px 0 0">Tax-deductible contribution</p>`,
    `<p style="margin:0 0 16px;color:#374151">Dear {firstName},</p>
<p style="margin:0 0 20px;color:#374151">Thank you for your generous contribution. This letter serves as your official donation receipt for tax purposes.</p>

<table cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
  <tr style="background:#f9fafb">
    <td style="padding:12px 20px;font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.5px">Receipt Details</td>
    <td></td>
  </tr>
  <tr>
    <td style="padding:12px 20px;font-size:13px;color:#6b7280;border-top:1px solid #e5e7eb">Donor</td>
    <td style="padding:12px 20px;font-size:13px;color:#1a1a1a;font-weight:500;border-top:1px solid #e5e7eb;text-align:right">{firstName} {lastName}</td>
  </tr>
  <tr>
    <td style="padding:12px 20px;font-size:13px;color:#6b7280;border-top:1px solid #e5e7eb">Date</td>
    <td style="padding:12px 20px;font-size:13px;color:#1a1a1a;font-weight:500;border-top:1px solid #e5e7eb;text-align:right">{lastGiftDate}</td>
  </tr>
  <tr>
    <td style="padding:12px 20px;font-size:13px;color:#6b7280;border-top:1px solid #e5e7eb">Amount</td>
    <td style="padding:12px 20px;font-size:18px;color:#16a34a;font-weight:700;border-top:1px solid #e5e7eb;text-align:right">{lastGiftAmount}</td>
  </tr>
  <tr>
    <td colspan="2" style="padding:12px 20px;font-size:11px;color:#9ca3af;border-top:1px solid #e5e7eb;background:#f9fafb">No goods or services were provided in exchange for this contribution.</td>
  </tr>
</table>

<p style="margin:20px 0 0;font-size:12px;color:#6b7280">{orgName} is a 501(c)(3) tax-exempt organization. EIN: XX-XXXXXXX. Please retain this receipt for your tax records.</p>`
  ),
};

// ---------------------------------------------------------------------------
// ONBOARDING
// ---------------------------------------------------------------------------

const ONBOARDING_WELCOME: StarterTemplate = {
  id: 'starter-onboarding-welcome',
  name: 'Welcome Email',
  description: 'Warm welcome for new donors or members',
  category: 'onboarding',
  subject: 'Welcome to {orgName}, {firstName}!',
  thumbnail: 'onboarding',
  htmlContent: wrap(
    HEADER_BAR('#2563eb'),
    `<h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0">Welcome!</h1>
<p style="color:#bfdbfe;font-size:14px;margin:8px 0 0">We're so glad you're here</p>`,
    `<h2 style="font-size:18px;font-weight:700;margin:0 0 12px">Hi {firstName},</h2>
<p style="margin:0 0 16px;color:#374151">Welcome to the {orgName} community! We're thrilled to have you join us in our mission.</p>

<h3 style="font-size:15px;font-weight:600;margin:20px 0 12px">Here's What to Expect</h3>

<table cellpadding="0" cellspacing="0" border="0" width="100%">
  <tr>
    <td style="padding:16px;background:#eff6ff;border-radius:8px;vertical-align:top" width="33%">
      <p style="margin:0 0 6px;font-size:24px">1</p>
      <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#1a1a1a">Stay Informed</p>
      <p style="margin:0;font-size:12px;color:#6b7280">Regular updates on our impact and programs</p>
    </td>
    <td width="12"></td>
    <td style="padding:16px;background:#eff6ff;border-radius:8px;vertical-align:top" width="33%">
      <p style="margin:0 0 6px;font-size:24px">2</p>
      <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#1a1a1a">Get Involved</p>
      <p style="margin:0;font-size:12px;color:#6b7280">Volunteer opportunities and community events</p>
    </td>
    <td width="12"></td>
    <td style="padding:16px;background:#eff6ff;border-radius:8px;vertical-align:top" width="33%">
      <p style="margin:0 0 6px;font-size:24px">3</p>
      <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#1a1a1a">Make an Impact</p>
      <p style="margin:0;font-size:12px;color:#6b7280">See how your support changes lives</p>
    </td>
  </tr>
</table>

<p style="margin:24px 0 0;color:#374151">If you have any questions, feel free to reply to this email — we'd love to hear from you.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#2563eb')}>Explore Our Work</a>
</p>`
  ),
};

// ---------------------------------------------------------------------------
// FOLLOW-UP
// ---------------------------------------------------------------------------

const FOLLOWUP_LAPSED: StarterTemplate = {
  id: 'starter-followup-lapsed',
  name: 'Re-engage Lapsed Donors',
  description: "Win back donors who haven't given recently",
  category: 'follow-up',
  subject: 'We miss you, {firstName}',
  thumbnail: 'follow-up',
  htmlContent: wrap(
    HEADER_BAR('#ea580c'),
    `<h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0">We Miss You</h1>
<p style="color:#fed7aa;font-size:14px;margin:8px 0 0">Your support has been incredible</p>`,
    `<h2 style="font-size:18px;font-weight:700;margin:0 0 12px">Hi {firstName},</h2>
<p style="margin:0 0 16px;color:#374151">It's been a while since we last heard from you, and we want you to know — <strong>your past support made a real difference.</strong></p>

<p style="margin:0 0 16px;color:#374151">Your total giving of {totalGiven} helped us achieve incredible things. We'd love for you to see what's happened since your last gift on {lastGiftDate}.</p>

<div style="background:#fff7ed;border-left:4px solid #ea580c;padding:16px 20px;border-radius:0 6px 6px 0;margin:20px 0">
  <p style="margin:0;font-size:14px;color:#9a3412;font-weight:600">Since your last gift, we've:</p>
  <ul style="padding-left:20px;margin:8px 0 0;color:#374151">
    <li style="margin-bottom:4px">Expanded to serve 3 new communities</li>
    <li style="margin-bottom:4px">Launched a mentorship program</li>
    <li style="margin-bottom:4px">Helped 200+ families achieve stability</li>
  </ul>
</div>

<p style="margin:0 0 20px;color:#374151">Your renewed support — at any level — would mean the world to us and the people we serve.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#ea580c')}>Give Again Today</a>
</p>
<p style="text-align:center;margin:12px 0 0;font-size:12px;color:#9ca3af">No amount is too small. Every gift counts.</p>`
  ),
};

const FOLLOWUP_POST_EVENT: StarterTemplate = {
  id: 'starter-followup-postevent',
  name: 'Post-Event Follow Up',
  description: 'Thank attendees and share event highlights',
  category: 'follow-up',
  subject: 'Thank you for joining us, {firstName}!',
  thumbnail: 'follow-up',
  htmlContent: wrap(
    HEADER_BAR('#4f46e5'),
    `<h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0">Thanks for Coming!</h1>
<p style="color:#c7d2fe;font-size:14px;margin:8px 0 0">Here's a recap of our event</p>`,
    `<p style="margin:0 0 12px;color:#374151">Hi {firstName},</p>
<p style="margin:0 0 20px;color:#374151">Thank you for joining us! Your presence helped make the event a success. Here are some highlights:</p>

<img src="https://placehold.co/540x200/eef2ff/4f46e5?text=Event+Photos" alt="Event highlights" style="width:100%;border-radius:6px;margin:0 0 20px">

<h3 style="font-size:15px;font-weight:600;margin:0 0 12px">By the Numbers</h3>
<table cellpadding="0" cellspacing="0" border="0" width="100%">
  <tr>
    <td style="padding:14px;background:#eef2ff;border-radius:6px;text-align:center" width="33%">
      <p style="margin:0;font-size:22px;font-weight:700;color:#4f46e5">120</p>
      <p style="margin:4px 0 0;font-size:11px;color:#6b7280">Attendees</p>
    </td>
    <td width="12"></td>
    <td style="padding:14px;background:#eef2ff;border-radius:6px;text-align:center" width="33%">
      <p style="margin:0;font-size:22px;font-weight:700;color:#4f46e5">$8,200</p>
      <p style="margin:4px 0 0;font-size:11px;color:#6b7280">Raised</p>
    </td>
    <td width="12"></td>
    <td style="padding:14px;background:#eef2ff;border-radius:6px;text-align:center" width="33%">
      <p style="margin:0;font-size:22px;font-weight:700;color:#4f46e5">15</p>
      <p style="margin:4px 0 0;font-size:11px;color:#6b7280">Auction Items</p>
    </td>
  </tr>
</table>

<p style="margin:24px 0 0;color:#374151">Couldn't get enough? Share the event with friends or check out photos from the evening.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#4f46e5')}>View Event Photos</a>
</p>`
  ),
};

// ---------------------------------------------------------------------------
// ANNOUNCEMENT
// ---------------------------------------------------------------------------

const ANNOUNCEMENT_GENERAL: StarterTemplate = {
  id: 'starter-announcement-general',
  name: 'General Announcement',
  description: 'Share important news with your supporters',
  category: 'announcement',
  subject: 'Exciting news from {orgName}!',
  thumbnail: 'announcement',
  htmlContent: wrap(
    HEADER_BAR('#0f766e'),
    `<h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0">Big News!</h1>
<p style="color:#99f6e4;font-size:14px;margin:8px 0 0">We have something exciting to share</p>`,
    `<h2 style="font-size:18px;font-weight:700;margin:0 0 12px">Hi {firstName},</h2>
<p style="margin:0 0 16px;color:#374151">We're thrilled to share some exciting news with you — and we wanted our closest supporters to be the first to know.</p>

<img src="https://placehold.co/540x200/f0fdfa/0f766e?text=Announcement" alt="Announcement" style="width:100%;border-radius:6px;margin:0 0 20px">

<h3 style="font-size:16px;font-weight:600;margin:0 0 8px">The Big Announcement</h3>
<p style="margin:0 0 16px;color:#374151">Write your main announcement here. Be clear, concise, and enthusiastic. Explain what this means for your community and why it matters.</p>

<h3 style="font-size:16px;font-weight:600;margin:20px 0 8px">What This Means for You</h3>
<p style="margin:0 0 16px;color:#374151">Explain the impact on your supporters. How does this change or improve things? What should they expect going forward?</p>

<h3 style="font-size:16px;font-weight:600;margin:20px 0 8px">What's Next</h3>
<p style="margin:0 0 20px;color:#374151">Outline the timeline or next steps. Give people something to look forward to.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#0f766e')}>Learn More</a>
</p>`
  ),
};

// ---------------------------------------------------------------------------
// GENERAL (blank / plain)
// ---------------------------------------------------------------------------

const GENERAL_BLANK: StarterTemplate = {
  id: 'starter-general-blank',
  name: 'Blank Template',
  description: 'Start from scratch with a clean, branded layout',
  category: 'general',
  subject: '',
  thumbnail: 'general',
  htmlContent: wrap(
    HEADER_BAR('#1f2937'),
    `<h1 style="color:#ffffff;font-size:20px;font-weight:700;margin:0">{orgName}</h1>`,
    `<h2 style="font-size:18px;font-weight:700;margin:0 0 12px">Hi {firstName},</h2>
<p style="margin:0 0 16px;color:#374151">Start writing your email here. This template gives you a clean, professional layout to work with.</p>

<p style="margin:0 0 16px;color:#374151">Add your content, images, and links — then preview before sending.</p>

<p style="text-align:center;margin:24px 0 0">
  <a href="#" ${BTN('#1f2937')}>Call to Action</a>
</p>`
  ),
};

const GENERAL_PLAIN_TEXT: StarterTemplate = {
  id: 'starter-general-plaintext',
  name: 'Plain Text Style',
  description: 'Personal, no-frills email that feels handwritten',
  category: 'general',
  subject: 'A quick note from {orgName}',
  thumbnail: 'general',
  htmlContent: `<p>Hi {firstName},</p>

<p>I wanted to reach out personally to share a quick update.</p>

<p>[Write your message here. Plain text emails feel more personal and often get higher engagement than heavily designed ones.]</p>

<p>Thanks for being part of our community. If you ever want to chat, just hit reply — I read every email.</p>

<p>Warmly,<br>
[Your Name]<br>
{orgName}</p>`,
};

// ---------------------------------------------------------------------------
// EXPORT
// ---------------------------------------------------------------------------

export const STARTER_TEMPLATES: StarterTemplate[] = [
  GENERAL_BLANK,
  GENERAL_PLAIN_TEXT,
  NEWSLETTER_MONTHLY,
  NEWSLETTER_MINIMAL,
  FUNDRAISING_APPEAL,
  FUNDRAISING_THANKYOU,
  FUNDRAISING_YEAR_END,
  EVENT_INVITATION,
  EVENT_REMINDER,
  RECEIPT_DONATION,
  ONBOARDING_WELCOME,
  FOLLOWUP_LAPSED,
  FOLLOWUP_POST_EVENT,
  ANNOUNCEMENT_GENERAL,
];
