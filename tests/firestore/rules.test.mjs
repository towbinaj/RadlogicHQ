/**
 * Firestore security rules tests. Run against the Firestore emulator:
 *   npm run test:rules
 * (needs Java; downloads the emulator on first run). Not part of
 * `npm run test:run`.
 *
 * Covers the 2026-12-01 security review: ownership can't be transferred,
 * template IDs are bound to the creator, shared templates are fetchable by
 * code but not listable, analytics counters only increment.
 */
import { readFileSync } from 'node:fs';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, increment,
} from 'firebase/firestore';

let env;
const ALICE = 'alice-uid';
const MALLORY = 'mallory-uid';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'radlogichq-rules-test',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const as = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const seed = (fn) => env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));

describe('user_templates', () => {
  it('owner can create and update own template', async () => {
    const db = as(ALICE);
    const ref = doc(db, 'user_templates', `${ALICE}_tirads_ps360`);
    await assertSucceeds(setDoc(ref, { userId: ALICE, toolId: 'tirads', templateId: 'ps360', config: {}, shareCode: null }));
    await assertSucceeds(setDoc(ref, { config: { a: 1 } }, { merge: true }));
  });
  it('cannot create a template under another user\'s ID', async () => {
    const ref = doc(as(MALLORY), 'user_templates', `${ALICE}_tirads_ps360`);
    await assertFails(setDoc(ref, { userId: MALLORY, toolId: 'tirads', templateId: 'ps360', config: {}, shareCode: null }));
  });
  it('cannot transfer a template to another user', async () => {
    const ref = doc(as(MALLORY), 'user_templates', `${MALLORY}_tirads_ps360`);
    await setDoc(ref, { userId: MALLORY, toolId: 'tirads', templateId: 'ps360', config: {}, shareCode: null });
    await assertFails(updateDoc(ref, { userId: ALICE }));
  });
  it('templates are private: others and anonymous users cannot read or list them', async () => {
    await seed((db) => setDoc(doc(db, 'user_templates', `${ALICE}_tirads_ps360`), { userId: ALICE, toolId: 'tirads', templateId: 'ps360', config: {}, shareCode: 'abcd1234' }));
    await assertFails(getDoc(doc(anon(), 'user_templates', `${ALICE}_tirads_ps360`)));
    await assertFails(getDocs(query(collection(anon(), 'user_templates'), where('shareCode', '!=', null))));
    await assertFails(getDoc(doc(as(MALLORY), 'user_templates', `${ALICE}_tirads_ps360`)));
    await assertSucceeds(getDocs(query(collection(as(ALICE), 'user_templates'), where('userId', '==', ALICE))));
  });
});

describe('shared_templates', () => {
  it('owner creates a share; anyone can fetch it by code; nobody can list shares', async () => {
    await assertSucceeds(setDoc(doc(as(ALICE), 'shared_templates', 'abcd1234ef'), { ownerUid: ALICE, toolId: 'tirads', templateId: 'ps360', config: {} }));
    await assertSucceeds(getDoc(doc(anon(), 'shared_templates', 'abcd1234ef')));
    await assertFails(getDocs(collection(anon(), 'shared_templates')));
    await assertFails(getDocs(collection(as(MALLORY), 'shared_templates')));
  });
  it('cannot create a share owned by someone else, overwrite, or delete another user\'s share', async () => {
    await assertFails(setDoc(doc(as(MALLORY), 'shared_templates', 'abcd1234ef'), { ownerUid: ALICE, toolId: 'tirads', templateId: 'ps360', config: {} }));
    await seed((db) => setDoc(doc(db, 'shared_templates', 'abcd1234ef'), { ownerUid: ALICE, toolId: 'tirads', templateId: 'ps360', config: {} }));
    await assertFails(setDoc(doc(as(MALLORY), 'shared_templates', 'abcd1234ef'), { ownerUid: MALLORY, toolId: 'x', templateId: 'y', config: {} }));
    await assertFails(deleteDoc(doc(as(MALLORY), 'shared_templates', 'abcd1234ef')));
    await assertSucceeds(deleteDoc(doc(as(ALICE), 'shared_templates', 'abcd1234ef')));
  });
  it('owner can list own shares (for account deletion)', async () => {
    await assertSucceeds(getDocs(query(collection(as(ALICE), 'shared_templates'), where('ownerUid', '==', ALICE))));
  });
});

describe('saved_reports', () => {
  it('owner can create, read and delete own report', async () => {
    const ref = doc(as(ALICE), 'saved_reports', 'r1');
    await assertSucceeds(setDoc(ref, { userId: ALICE, toolId: 'tirads', reportText: 'x', label: 'l' }));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(deleteDoc(ref));
  });
  it('cannot create a report for someone else or transfer one', async () => {
    await assertFails(setDoc(doc(as(MALLORY), 'saved_reports', 'r2'), { userId: ALICE, toolId: 'tirads', reportText: 'x', label: 'l' }));
    const ref = doc(as(MALLORY), 'saved_reports', 'r3');
    await setDoc(ref, { userId: MALLORY, toolId: 'tirads', reportText: 'x', label: 'l' });
    await assertFails(updateDoc(ref, { userId: ALICE }));
  });
  it('others cannot read a report', async () => {
    await seed((db) => setDoc(doc(db, 'saved_reports', 'r4'), { userId: ALICE, toolId: 't', reportText: 'x', label: 'l' }));
    await assertFails(getDoc(doc(as(MALLORY), 'saved_reports', 'r4')));
  });
});

describe('analytics_aggregate', () => {
  it('counters can only be incremented by one', async () => {
    const ref = doc(anon(), 'analytics_aggregate', 'tool:tirads:opens');
    await assertSucceeds(setDoc(ref, { count: increment(1) }, { merge: true }));
    await assertSucceeds(setDoc(ref, { count: increment(1) }, { merge: true }));
    await assertFails(setDoc(ref, { count: 999999 }, { merge: true }));
    await assertFails(setDoc(ref, { count: increment(1), junk: 'x' }, { merge: true }));
    await assertFails(deleteDoc(ref));
    await assertSucceeds(getDoc(ref));
  });
  it('rejects odd counter IDs and non-count documents', async () => {
    await assertFails(setDoc(doc(anon(), 'analytics_aggregate', 'x'.repeat(200)), { count: increment(1) }, { merge: true }));
    await assertFails(setDoc(doc(anon(), 'analytics_aggregate', 'tool:a:opens2'), { count: 5 }));
  });
});
