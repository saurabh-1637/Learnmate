import { describe, it, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function setupDom() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost:3000/',
    pretendToBeVisual: true,
  });

  const { window } = dom;
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: 375,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: 812,
  });

  window.scrollTo = () => {};
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes('prefers-reduced-motion') || query.includes('max-width'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;

  globalThis.window = window as unknown as Window & typeof globalThis;
  globalThis.document = window.document;
  globalThis.matchMedia = window.matchMedia;
  Object.defineProperty(globalThis, 'navigator', {
    value: window.navigator,
    configurable: true,
  });
  globalThis.HTMLElement = window.HTMLElement;
  globalThis.HTMLInputElement = window.HTMLInputElement;
  globalThis.HTMLTextAreaElement = window.HTMLTextAreaElement;
  globalThis.HTMLFormElement = window.HTMLFormElement;
  globalThis.HTMLButtonElement = window.HTMLButtonElement;
  globalThis.SVGElement = window.SVGElement;
  globalThis.Element = window.Element;
  globalThis.Node = window.Node;
  globalThis.Event = window.Event;
  globalThis.MouseEvent = window.MouseEvent;
  globalThis.KeyboardEvent = window.KeyboardEvent;
  globalThis.getComputedStyle = window.getComputedStyle;
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) =>
    setTimeout(() => cb(Date.now()), 0) as unknown as number;
  globalThis.cancelAnimationFrame = (id: number) => clearTimeout(id);

  return dom;
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  proto?.set?.call(input, value);
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

async function flushUi(ms = 80) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

async function waitForText(container: HTMLElement, text: string, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (container.textContent?.includes(text)) {
      return;
    }
    await flushUi(50);
  }
  throw new Error(`Timed out waiting for text "${text}". Got: ${container.textContent?.slice(0, 200)}`);
}

describe('LearnMate AI Frontend — Mobile Layout & Navigation Tests', () => {
  let dom: JSDOM;
  let root: Root | null = null;
  let container: HTMLElement;
  let originalFetch: typeof globalThis.fetch;
  let App: React.ComponentType;
  let createRoot: (container: Element | DocumentFragment) => Root;

  before(async () => {
    dom = setupDom();
    originalFetch = globalThis.fetch;
    ({ default: App } = await import('../src/App'));
    ({ createRoot } = await import('react-dom/client'));
  });

  after(() => {
    globalThis.fetch = originalFetch;
    dom.window.close();
  });

  beforeEach(() => {
    window.history.replaceState({}, '', '/');
    container = document.createElement('div');
    document.body.appendChild(container);

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/auth/login')) {
        return new Response(
          JSON.stringify({
            token: 'lm_test_bearer_token',
            user: {
              uid: 'pwd_test_student_1',
              email: 'alex.rivera@university.edu',
              displayName: 'Alex Rivera',
              provider: 'password',
              emailVerified: true,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/api/auth/logout')) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/api/tutor/start')) {
        const headers = (init?.headers || {}) as Record<string, string>;
        if (!headers.Authorization?.startsWith('Bearer ')) {
          return new Response(JSON.stringify({ error: 'Authentication required.' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            runId: '11111111-1111-4111-8111-111111111111',
            type: 'welcome',
            message:
              "Hi! I'm your learning tutor. Try solving the problem step by step. I'll guide you instead of simply giving you the answer.",
            turn: 0,
            hintsUsed: 0,
            isComplete: false,
            understanding: null,
            nextStep: null,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ error: 'Unexpected fetch in frontend test' }), {
        status: 500,
      });
    }) as typeof globalThis.fetch;
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
  });

  it('Test 13: Unauthenticated routes redirect to Login, and authenticated mobile views render cleanly at 375px', async () => {
    const appCss = fs.readFileSync(path.resolve(process.cwd(), 'src/App.css'), 'utf8');
    assert.match(appCss, /overflow-x:\s*hidden/);

    await act(async () => {
      root = createRoot(container);
      root.render(React.createElement(App));
    });
    await flushUi(100);

    // 1. Login page on 375px mobile hides desktop showcase and includes Google Sign-In
    assert.ok(container.textContent?.includes('Welcome Back!'));
    assert.ok(container.textContent?.includes('Continue with Google'));
    const showcaseWrapper = container.querySelector('.hidden.md\\:block');
    assert.ok(showcaseWrapper, '3D showcase must collapse cleanly on mobile via hidden md:block');

    // 2. Unauthenticated direct navigation to /dashboard redirects back to /
    await act(async () => {
      window.history.pushState({}, '', '/dashboard');
      window.dispatchEvent(new window.PopStateEvent('popstate'));
    });
    await flushUi(80);
    assert.equal(window.location.pathname, '/');
    assert.ok(container.textContent?.includes('Welcome Back!'));

    // 3. Sign in to inspect authenticated mobile /dashboard and /learn/binary-search layouts
    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#login-password') as HTMLInputElement;
    const loginForm = emailInput.closest('form') as HTMLFormElement;
    await act(async () => {
      setNativeInputValue(emailInput, 'alex.rivera@university.edu');
      setNativeInputValue(passwordInput, 'SecurePass123');
    });
    await act(async () => {
      loginForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    });
    await waitForText(container, 'Welcome back, Student!');

    assert.ok(container.textContent?.includes('Welcome back, Student!'));
    const floatingDock = container.querySelector('nav[aria-label="Floating bottom navigation"]');
    assert.ok(floatingDock, 'Floating bottom navigation should render for mobile navigation');
    assert.ok(floatingDock.textContent?.includes('Home'));
    assert.ok(floatingDock.textContent?.includes('Learn'));
    assert.ok(floatingDock.textContent?.includes('Progress'));
    assert.ok(floatingDock.textContent?.includes('Profile'));

    // 4. Navigate to /learn/binary-search on mobile
    await act(async () => {
      window.history.pushState({}, '', '/learn/binary-search');
      window.dispatchEvent(new window.PopStateEvent('popstate'));
    });
    await waitForText(container, "Let's Master Binary Search");

    assert.ok(container.textContent?.includes("Let's Master Binary Search"));
    const mobileLearnNav = container.querySelector('nav[aria-label="Mobile learning navigation"]');
    assert.ok(mobileLearnNav, 'Mobile learning navigation strip should exist');
    assert.match(mobileLearnNav.className, /md:hidden/);

    const arrayGrid = container.querySelector('[aria-label="Sorted array elements"]');
    assert.ok(arrayGrid, 'Array visualizer grid must render');
    assert.match(arrayGrid.className, /grid-cols-3/);
    assert.equal(arrayGrid.querySelectorAll('button').length, 9);
  });

  it('Test 14: Login navigates to Dashboard, Start Learning opens Binary Search, and Logout returns to Login', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(React.createElement(App));
    });
    await waitForText(container, 'Welcome Back!');

    assert.equal(window.location.pathname, '/');

    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#login-password') as HTMLInputElement;
    const loginForm = emailInput.closest('form') as HTMLFormElement;

    await act(async () => {
      setNativeInputValue(emailInput, 'alex.rivera@university.edu');
      setNativeInputValue(passwordInput, 'SecurePass123');
    });

    await act(async () => {
      loginForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    });

    await waitForText(container, 'Welcome back, Student!');

    assert.equal(window.location.pathname, '/dashboard');
    assert.ok(container.textContent?.includes('Binary Search'));
    assert.ok(container.textContent?.includes('Not Started'));
    assert.ok(container.textContent?.includes('Your learning journey starts here!'));

    // Click Start Learning -> /learn/binary-search
    const startLearningBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Start Learning')
    );
    assert.ok(startLearningBtn, 'Start Learning button should be present');

    await act(async () => {
      startLearningBtn.click();
    });
    await waitForText(container, "Let's Master Binary Search");
    await waitForText(container, 'Hints:0/2');

    assert.equal(window.location.pathname, '/learn/binary-search');
    assert.ok(container.textContent?.includes('Turns:0/3'));

    // Click Back to Dashboard -> /dashboard
    const backBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Dashboard')
    );
    assert.ok(backBtn, 'Back to Dashboard button should be present');

    await act(async () => {
      backBtn.click();
    });
    await waitForText(container, 'Welcome back, Student!');

    assert.equal(window.location.pathname, '/dashboard');

    // Click Logout -> /
    const logoutBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Logout')
    );
    assert.ok(logoutBtn, 'Logout button should be present');

    await act(async () => {
      logoutBtn.click();
    });
    await waitForText(container, 'Welcome Back!');

    assert.equal(window.location.pathname, '/');
  });

  it('Test 15: Accessibility landmarks, skip link, validation focus/ARIA, and keyboard array navigation work cleanly', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(React.createElement(App));
    });
    await waitForText(container, 'Welcome Back!');

    // 1. Skip link and #main-content landmark
    const skipLink = container.querySelector('a[href="#main-content"]');
    assert.ok(skipLink, 'Skip to main content link must exist');
    const mainLandmark = container.querySelector('#main-content');
    assert.ok(mainLandmark, 'Main landmark with id="main-content" must exist');

    // 2. Empty login submission sets aria-invalid, aria-describedby, and focuses email input
    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#login-password') as HTMLInputElement;
    const loginForm = emailInput.closest('form') as HTMLFormElement;
    await act(async () => {
      loginForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    });
    await flushUi(50);

    assert.equal(emailInput.getAttribute('aria-invalid'), 'true');
    assert.equal(emailInput.getAttribute('aria-describedby'), 'login-email-error');
    assert.equal(document.activeElement, emailInput);

    // 3. Sign in and test dashboard aria-current + keyboard arrow navigation in Binary Search visualizer
    await act(async () => {
      setNativeInputValue(emailInput, 'alex.rivera@university.edu');
      setNativeInputValue(passwordInput, 'SecurePass123');
    });
    await act(async () => {
      loginForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    });
    await waitForText(container, 'Welcome back, Student!');

    const activeTopNavBtn = container.querySelector(
      'nav[aria-label="Primary dashboard navigation"] button[aria-current="page"]'
    );
    assert.ok(activeTopNavBtn, 'Active top nav tab should expose aria-current="page"');

    const startLearningBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Start Learning')
    );
    await act(async () => {
      startLearningBtn?.click();
    });
    await waitForText(container, "Let's Master Binary Search");

    const arrayButtons = Array.from(
      container.querySelectorAll('[aria-label="Sorted array elements"] button')
    ) as HTMLButtonElement[];
    assert.equal(arrayButtons.length, 9);

    await act(async () => {
      arrayButtons[0].click();
      arrayButtons[0].dispatchEvent(
        new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    await flushUi(50);

    assert.equal(arrayButtons[1].getAttribute('aria-pressed'), 'true');
    assert.ok(container.textContent?.includes('Index 1'));
  });
});
