import { assertEquals } from 'jsr:@std/assert@1';
import { aalFromToken } from './auth.ts';

const b64url = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = (payload: unknown) => `${b64url({ alg: 'ES256' })}.${b64url(payload)}.sig`;

Deno.test('aalFromToken reads aal1 and aal2', () => {
  assertEquals(aalFromToken(token({ aal: 'aal2', sub: 'u' })), 'aal2');
  assertEquals(aalFromToken(token({ aal: 'aal1' })), 'aal1');
});

Deno.test('aalFromToken is null when the claim is missing or the token is malformed', () => {
  assertEquals(aalFromToken(token({ sub: 'u' })), null);
  assertEquals(aalFromToken(token({ aal: 2 })), null);
  assertEquals(aalFromToken('not-a-jwt'), null);
  assertEquals(aalFromToken(''), null);
});
