import { describe, it, expect } from 'vitest';
import { buildIssueBody, escapeMd } from './feedback.js';

describe('feedback issue body (security review 2026-12-01)', () => {
  it('neutralizes @-mentions and #-references so spam cannot ping users or link issues', () => {
    const out = escapeMd('hi @octocat see #12');
    expect(out).not.toMatch(/(^|[^\\])@octocat/);
    expect(out).not.toMatch(/(^|[^\\])#12/);
  });
  it('escapes markdown link, image and html syntax', () => {
    const out = escapeMd('![x](https://e.vil/p.png) [a](b) <b>');
    expect(out).not.toContain('![');
    expect(out).not.toMatch(/(^|[^\\])\[a\]/);
    expect(out).not.toMatch(/(^|[^\\])</);
  });
  it('never publishes the submitter email (the repo is public)', () => {
    const body = buildIssueBody({ body: 'Something broke here.', page: '/x', userAgent: 'UA', email: 'person@example.com', ipHash: 'abc' });
    expect(body).not.toContain('person@example.com');
    expect(body).not.toMatch(/Contact/);
  });
  it('does not wrap user input in code spans (backticks cannot close them)', () => {
    const body = buildIssueBody({ body: 'Body text here.', page: '/a`b', userAgent: 'x`y', ipHash: 'abc' });
    expect(body).not.toMatch(/`\/a/);
    expect(body).toContain('Page: /a\\`b');
  });
});
