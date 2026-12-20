import { SignOutButton } from './SignOutButton';

export default function StaffOnly() {
  return (
    <main className="grid h-full place-items-center overflow-y-auto p-s2">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-s3 text-center shadow-md">
        <h1 className="text-title-lg">Staff only</h1>
        <p className="mb-s3 mt-s1 text-body text-ink-muted">This console is for FreshKart staff. Your account does not have access. If you should, ask a super admin to add you.</p>
        <SignOutButton />
      </div>
    </main>
  );
}
