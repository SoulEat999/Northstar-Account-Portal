import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/**
 * Optional Northstar Account Portal load-test script (k6).
 *
 * WARNING:
 * - Do NOT run aggressive 10,000-user load tests against a local laptop or any
 *   external system without explicit authorisation and isolated staging hardware.
 * - Default configuration below is a gentle local smoke profile (10 VUs).
 *
 * Usage (staging example):
 *   k6 run -e BASE_URL=https://staging.example.com \
 *          -e DEMO_EMAIL=demo@northstar.test \
 *          -e DEMO_PASSWORD=DemoPass!2026 \
 *          tests/load/k6_auth_load_test.js
 */

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5173';
const DEMO_EMAIL = __ENV.DEMO_EMAIL || 'demo@northstar.test';
const DEMO_PASSWORD = __ENV.DEMO_PASSWORD || 'DemoPass!2026';

const errorRate = new Rate('northstar_errors');
const meLatency = new Trend('northstar_me_duration_ms');

export const options = {
  stages: __ENV.PROFILE === 'staging'
    ? [
        { duration: '2m', target: 250 },
        { duration: '3m', target: 1000 },
        { duration: '5m', target: 2500 },
        { duration: '5m', target: 5000 },
        { duration: '5m', target: 10000 },
        { duration: '3m', target: 0 },
      ]
    : [
        { duration: '15s', target: 5 },
        { duration: '30s', target: 10 },
        { duration: '15s', target: 0 },
      ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    http_req_failed: ['rate<0.01'],
    northstar_errors: ['rate<0.01'],
  },
};

function extractCsrfToken(res) {
  const cookies = res.cookies['csrftoken'];
  if (cookies && cookies.length > 0) {
    return cookies[0].value;
  }
  try {
    const body = res.json();
    return body && body.data ? body.data.csrfToken : '';
  } catch (_) {
    return '';
  }
}

export default function () {
  const jar = http.cookieJar();

  group('CSRF + Health Check', () => {
    const health = http.get(`${BASE_URL}/api/health/`);
    check(health, { 'health 200': (r) => r.status === 200 });

    const csrfRes = http.get(`${BASE_URL}/api/auth/csrf/`, { jar });
    const csrfOk = check(csrfRes, { 'csrf 200': (r) => r.status === 200 });
    if (!csrfOk) {
      errorRate.add(1);
      return;
    }

    const csrfToken = extractCsrfToken(csrfRes);

    group('Login -> Authenticated Dashboard -> Logout', () => {
      const loginRes = http.post(
        `${BASE_URL}/api/auth/login/`,
        JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
        {
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken,
          },
          jar,
        }
      );

      const loginOk = check(loginRes, {
        'login 200': (r) => r.status === 200,
      });
      errorRate.add(loginOk ? 0 : 1);
      if (!loginOk) return;

      // Simulate active user reading dashboard & profile with think time.
      const meRes = http.get(`${BASE_URL}/api/auth/me/`, { jar });
      meLatency.add(meRes.timings.duration);
      check(meRes, { 'me 200': (r) => r.status === 200 });

      sleep(2);

      const profileRes = http.get(`${BASE_URL}/api/profile/`, { jar });
      check(profileRes, { 'profile 200': (r) => r.status === 200 });

      const refreshedCsrf = extractCsrfToken(http.get(`${BASE_URL}/api/auth/csrf/`, { jar }));
      const logoutRes = http.post(`${BASE_URL}/api/auth/logout/`, null, {
        headers: {
          'X-CSRFToken': refreshedCsrf,
        },
        jar,
      });
      check(logoutRes, { 'logout 200': (r) => r.status === 200 });
    });
  });

  sleep(1);
}
