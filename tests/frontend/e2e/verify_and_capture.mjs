/**
 * Northstar Secure Account Portal — Full End-to-End Verification & Screenshot Capture
 *
 * Exercises both complete academic workflows against the live running Docker stack:
 *   1. Register -> Mailpit Email OTP -> Verify Email -> Login -> Dashboard -> Logout
 *   2. Forgot Password -> Mailpit Reset OTP -> Reset Password -> Login with New Password
 *
 * Saves genuine screenshots to ../../../screenshots/
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCREENSHOT_DIR = path.resolve(__dirname, '../../../screenshots');
const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const MAILPIT_URL = process.env.MAILPIT_URL || 'http://localhost:8025';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function waitForMailpitOtp(recipientEmail, subjectContains, excludeIds = new Set(), timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/messages`);
    if (res.ok) {
      const data = await res.json();
      const messages = data.messages || [];
      for (const msg of messages) {
        if (excludeIds.has(msg.ID)) continue;
        const toAddresses = (msg.To || []).map((t) => (t.Address || '').toLowerCase());
        const subject = msg.Subject || '';
        if (
          toAddresses.includes(recipientEmail.toLowerCase()) &&
          subject.toLowerCase().includes(subjectContains.toLowerCase())
        ) {
          const detailRes = await fetch(`${MAILPIT_URL}/api/v1/message/${msg.ID}`);
          if (detailRes.ok) {
            const detail = await detailRes.json();
            const text = `${detail.Text || ''}\n${detail.HTML || ''}`;
            const match = text.match(/\b(\d{6})\b/);
            if (match) {
              return { otp: match[1], messageId: msg.ID };
            }
          }
        }
      }
    }
    await new Promise((r) => setTimeout(r, 750));
  }
  throw new Error(`Timed out waiting for Mailpit email to ${recipientEmail} matching "${subjectContains}"`);
}

async function fillOtp(page, idPrefix, otp) {
  for (let i = 0; i < 6; i++) {
    await page.locator(`#${idPrefix}-${i}`).fill(otp[i]);
  }
}

async function main() {
  const testEmail = `e2e.${Date.now()}@northstar.test`;
  const testName = 'Ishaan Verma';
  const initialPassword = 'NorthstarTest!2026';
  const resetPassword = 'NorthstarReset!2027';

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const seenMailIds = new Set();

  try {
    console.log(`1. Capturing Landing Page (${BASE_URL}/)...`);
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Secure account management');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-landing-page.png'), fullPage: true });

    console.log('2. Testing Registration form & capturing Registration Page...');
    await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle' });
    await page.getByLabel('Full name').fill(testName);
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill(initialPassword);
    await page.getByLabel('Confirm password').fill(initialPassword);
    await page.getByLabel(/Terms of Service/i).check();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-registration-page.png'), fullPage: true });

    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('**/verify-email');
    await page.waitForSelector('text=Verify your email');

    console.log('3. Fetching verification OTP from Mailpit...');
    const verifyMail = await waitForMailpitOtp(testEmail, 'Verify your Northstar', seenMailIds);
    seenMailIds.add(verifyMail.messageId);
    console.log(`   Received verification OTP message id=${verifyMail.messageId}`);

    console.log('4. Capturing verification email inside Mailpit Web UI...');
    const mailPage = await context.newPage();
    await mailPage.setViewportSize({ width: 1440, height: 900 });
    await mailPage.goto(`${MAILPIT_URL}/`, { waitUntil: 'networkidle' });
    await mailPage.getByText('Verify your Northstar account email').first().click();
    await mailPage.waitForTimeout(1000);
    await mailPage.screenshot({ path: path.join(SCREENSHOT_DIR, '04-mailpit-verification-email.png'), fullPage: false });
    await mailPage.close();

    console.log('5. Verifying unverified login is blocked before OTP confirmation...');
    const unverifiedCheckPage = await context.newPage();
    await unverifiedCheckPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await unverifiedCheckPage.getByLabel('Email address').fill(testEmail);
    await unverifiedCheckPage.getByLabel('Password', { exact: true }).fill(initialPassword);
    await unverifiedCheckPage.getByRole('button', { name: 'Sign in' }).click();
    await unverifiedCheckPage.waitForSelector('text=verify your email address before signing in');
    await unverifiedCheckPage.close();

    console.log('6. Capturing Email OTP Verification Page & submitting OTP...');
    await fillOtp(page, 'otp-digit', verifyMail.otp);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-email-otp-verification.png'), fullPage: true });
    await page.getByRole('button', { name: 'Verify email' }).click();
    await page.waitForURL('**/login', { timeout: 10000 });
    await page.waitForSelector('text=Email verified');

    console.log('7. Capturing Login Page & signing in...');
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill(initialPassword);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-login-page.png'), fullPage: true });
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await page.waitForSelector(`text=Welcome back, Ishaan`);

    console.log('8. Verifying session survives page refresh...');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`text=Welcome back, Ishaan`);
    await page.waitForSelector(`text=${testEmail}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-personalised-dashboard.png'), fullPage: true });

    console.log('9. Testing Logout & capturing post-logout Login Page...');
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await page.waitForURL('**/login', { timeout: 10000 });
    await page.waitForSelector('text=securely signed out');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-post-logout.png'), fullPage: true });

    console.log('10. Verifying protected /dashboard redirects to /login after logout...');
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    assert.ok(page.url().includes('/login'), 'Expected redirect to /login when logged out');

    console.log('11. Testing Forgot Password & capturing page...');
    await page.goto(`${BASE_URL}/forgot-password`, { waitUntil: 'networkidle' });
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByRole('button', { name: 'Send reset code' }).click();
    await page.waitForSelector('text=If an account exists');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-forgot-password.png'), fullPage: true });

    console.log('12. Fetching password reset OTP from Mailpit...');
    const resetMail = await waitForMailpitOtp(testEmail, 'Reset your Northstar', seenMailIds);
    seenMailIds.add(resetMail.messageId);

    console.log('13. Capturing Password Reset Page & resetting password...');
    await page.getByRole('button', { name: 'Enter reset code' }).click();
    await page.waitForURL('**/reset-password');
    await fillOtp(page, 'reset-otp-digit', resetMail.otp);
    await page.getByLabel('New password', { exact: true }).fill(resetPassword);
    await page.getByLabel('Confirm new password').fill(resetPassword);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-password-reset.png'), fullPage: true });
    await page.getByRole('button', { name: 'Reset password' }).click();
    await page.waitForURL('**/login', { timeout: 10000 });
    await page.waitForSelector('text=Password updated');

    console.log('14. Verifying login with NEW password succeeds...');
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill(resetPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await page.waitForSelector('text=Welcome back, Ishaan');

    console.log('ALL E2E FLOWS & SCREENSHOTS PASSED SUCCESSFULLY.');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('E2E verification failed:', err);
  process.exit(1);
});
