import { z } from '../_shared/deps.ts';
import { HttpError, unwrap } from '../_shared/errors.ts';
import { handleRaw, parseJson } from '../_shared/http.ts';
import { verifyEnrollingStaff } from '../_shared/auth.ts';

const schema = z.object({
  setup_code: z.string({ required_error: 'Enter the setup code.' }).trim().regex(/^\d{8}$/, 'Enter the 8-digit setup code from your admin.'),
});

const REFUSED: Record<string, [number, string, string]> = {
  NO_WINDOW: [409, 'NO_WINDOW', 'Two-step setup isn’t open for your account, or it has expired. Ask a super admin to open it again.'],
  NO_FACTOR: [409, 'NO_FACTOR', 'Sign in again and set up your authenticator, then enter the setup code.'],
  BAD_CODE: [400, 'BAD_CODE', 'That setup code is wrong. Check it with your admin and try again.'],
  TOO_MANY: [429, 'TOO_MANY', 'Too many wrong setup codes. Ask a super admin to open two-step setup again.'],
};

/**
 * Approves a new staff authenticator. The person has just turned it on (their session is aal2 with it) and now gives the
 * one-time setup code that a super admin handed them out of band (open_staff_enrollment). approve_staff_factor checks the
 * code, approves exactly the factor this session used, and closes the window. Until then the factor gives no admin access
 * (staff_factor_ok), so knowing the password and watching for an open window is not enough.
 */
export const handler = handleRaw(async (req, raw, deps) => {
  const staff = await verifyEnrollingStaff(req);
  const { setup_code } = parseJson(raw, schema);
  const result = unwrap<string>(await deps.admin().rpc('approve_staff_factor', { p_user: staff.id, p_session: staff.session, p_code: setup_code }));
  if (result === 'APPROVED') return { approved: true };
  const [status, code, message] = REFUSED[result] ?? [500, 'UNKNOWN', 'Something went wrong. Try again.'];
  throw new HttpError(status, code, message);
});
