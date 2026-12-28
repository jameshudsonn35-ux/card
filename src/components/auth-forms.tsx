"use client";

import { useEffect, useTransition, useState, type ReactNode } from "react";
import { AsYouType, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { loginAction, registerAction, requestPasswordResetAction, verifyPasswordResetCodeAction, resetPasswordAction, verifyEmailAction, resendVerificationAction, staffLoginAction } from "@/actions/auth";
import { Field } from "@/components/forms";
import { SearchSelect } from "@/components/calculator";

export type CountryOpt = { id: number; name: string; iso2: string; callingCode: string; currency: string };

const PHONE_SAMPLES: Record<string, string> = {
  NG: "08000000000", GH: "0201234567", KE: "0712345678", ZA: "0821234567",
  UG: "0772123456", TZ: "0712345678", RW: "0788123456", US: "2025550123",
  GB: "07400123456", CA: "4165550123", DE: "03012345678", FR: "0612345678",
  AU: "0412345678",
};

function PasswordInput({ name, placeholder }: { name: string; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} name={name} placeholder={placeholder} className="input-field pr-11" required minLength={8} />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink" aria-label="Toggle password visibility">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function useSubmit() {
  const [pending, start] = useTransition();
  const run = (action: (fd: FormData) => Promise<{ ok: boolean; error?: string } | void>) =>
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      start(async () => {
        const res = await action(fd);
        if (res && !res.ok) toast.error(res.error ?? "Something went wrong.");
      });
    };
  return { pending, run };
}

export function LoginForm({ next }: { next?: string }) {
  const { pending, run } = useSubmit();
  return (
    <form onSubmit={run(loginAction)} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email address" required>
        <input type="email" name="email" className="input-field" placeholder="you@example.com" required autoComplete="email" />
      </Field>
      <Field label="Password" required>
        <PasswordInput name="password" placeholder="••••••••" />
      </Field>
      <button disabled={pending} className="btn btn-primary w-full py-3.5">
        {pending && <Loader2 className="size-4 animate-spin" />} Sign in
      </button>
      <div className="text-center">
        <a href="/forgot-password" className="text-sm font-medium text-ink-muted transition-colors hover:text-ink">Forgot your password?</a>
      </div>
    </form>
  );
}

export function StaffLoginForm({ portal }: { portal: string }) {
  const { pending, run } = useSubmit();
  return (
    <form onSubmit={run(staffLoginAction)} className="space-y-4">
      <Field label="Staff email" required>
        <input type="email" name="email" className="input-field" placeholder="you@cardnova.app" required />
      </Field>
      <Field label="Password" required>
        <PasswordInput name="password" placeholder="••••••••" />
      </Field>
      <button disabled={pending} className="btn btn-primary w-full py-3.5">
        {pending && <Loader2 className="size-4 animate-spin" />} Sign in to {portal}
      </button>
      <p className="text-center text-xs text-ink-muted">Staff accounts only. Customers sign in at the main portal.</p>
    </form>
  );
}

export function RegisterForm({ countries, referral }: { countries: CountryOpt[]; referral?: string }) {
  const { pending, run } = useSubmit();
  const [countryId, setCountryId] = useState(String(countries[0]?.id ?? ""));
  const [phone, setPhone] = useState("");
  const country = countries.find((c) => String(c.id) === countryId);
  const parsedPhone = phone
    ? parsePhoneNumberFromString(phone, (country?.iso2 ?? "NG") as CountryCode)
    : null;
  const phoneComplete = parsedPhone?.isValid() ?? false;
  const phoneInvalid = Boolean(parsedPhone?.isPossible() && !parsedPhone.isValid());
  const phonePlaceholder = country
    ? new AsYouType(country.iso2 as CountryCode).input(PHONE_SAMPLES[country.iso2] ?? "8000000000")
    : "800 000 0000";
  const countryItems = countries.map((c) => ({
    value: String(c.id),
    label: c.name,
    sub: c.currency,
    iso2: c.iso2,
  }));
  return (
    <form onSubmit={run(registerAction)} className="space-y-4">
      <input type="hidden" name="countryId" value={countryId} />
      <Field label="Full name" required>
        <input name="fullName" className="input-field" placeholder="Ada Lovelace" required minLength={2} autoComplete="name" />
      </Field>
      <Field label="Email address" required>
        <input type="email" name="email" className="input-field" placeholder="you@example.com" required autoComplete="email" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Country" required>
          <SearchSelect
            items={countryItems}
            value={countryId}
            onChange={(value) => {
              setCountryId(value);
              setPhone("");
            }}
            placeholder="Select country"
          />
        </Field>
        <Field label="Phone (optional)" hint={phoneInvalid ? "Enter a valid phone number for this country." : undefined}>
          <div className="relative">
            {country && (
              <span className="absolute left-4 top-1/2 -translate-y-1/2 border-r border-line pr-3 text-sm font-semibold tabular text-ink">
                {country.callingCode}
              </span>
            )}
            <input
              name="phone"
              value={phone}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, "");
                const currentDigits = phone.replace(/\D/g, "");
                if (phoneComplete && digits.length > currentDigits.length) return;
                const formatter = new AsYouType((country?.iso2 ?? "NG") as CountryCode);
                setPhone(formatter.input(digits));
              }}
              className="input-field !pl-16"
              placeholder={phonePlaceholder}
              autoComplete="tel"
              aria-label="Phone number"
              aria-invalid={phoneInvalid}
            />
          </div>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Password" required hint="8+ chars, letters & numbers">
          <PasswordInput name="password" placeholder="••••••••" />
        </Field>
        <Field label="Confirm password" required>
          <PasswordInput name="confirmPassword" placeholder="••••••••" />
        </Field>
      </div>
      <Field label="Referral code (optional)">
        <input name="referralCode" defaultValue={referral ?? ""} className="input-field uppercase" placeholder="E.g. ADA12345" />
      </Field>
      <button disabled={pending} className="btn btn-primary w-full py-3.5">
        {pending && <Loader2 className="size-4 animate-spin" />} Create account
      </button>
      <p className="text-center text-xs leading-relaxed text-ink-muted">
        By creating an account you agree to our <a href="/legal/terms" className="underline">Terms</a> and <a href="/legal/privacy" className="underline">Privacy Policy</a>.
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [pending, start] = useTransition();
  const [stage, setStage] = useState<"request" | "code" | "password">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [resendAt, setResendAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const resendSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const codeSeconds = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const formatCountdown = (seconds: number) =>
    `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <div>
      {stage === "request" ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setEmail(String(fd.get("email") ?? ""));
            start(async () => {
              const res = await requestPasswordResetAction(fd);
              if (res && !res.ok) {
                toast.error(res.error ?? "Could not send reset code.");
                if (res.retryAfterSeconds) setResendAt(Date.now() + res.retryAfterSeconds * 1000);
                return;
              }
              toast.success("A reset code is on its way.");
              setResendAt(Date.now() + (res.retryAfterSeconds ?? 60) * 1000);
              setExpiresAt(res.expiresAt ? Date.parse(res.expiresAt) : Date.now() + 10 * 60 * 1000);
              setNow(Date.now());
              setStage("code");
            });
          }}
        >
          <Field label="Email address" required>
            <input type="email" name="email" className="input-field" placeholder="you@example.com" required />
          </Field>
          <button disabled={pending} className="btn btn-primary w-full py-3.5">
            {pending && <Loader2 className="size-4 animate-spin" />} Send reset code
          </button>
        </form>
      ) : stage === "code" ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const res = await verifyPasswordResetCodeAction(fd);
              if (res && !res.ok) {
                toast.error(res.error ?? "Invalid reset code.");
                return;
              }
              setCode(String(fd.get("code") ?? ""));
              setExpiresAt(res.expiresAt ? Date.parse(res.expiresAt) : expiresAt);
              setStage("password");
            });
          }}
        >
          <input type="hidden" name="email" value={email} />
          <div className="flex items-start gap-3 rounded-2xl border border-info/20 bg-info-soft p-4 text-sm text-info">
            <MailCheck className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">Check your inbox</p>
              <p className="mt-0.5 text-xs opacity-80">
                {codeSeconds > 0 ? `Code expires in ${formatCountdown(codeSeconds)}.` : "This code has expired. Request a new one."}
              </p>
            </div>
          </div>
          <Field label="Reset code" required>
            <input name="code" disabled={codeSeconds === 0} className="input-field tabular tracking-[0.3em]" placeholder="123456" required maxLength={6} inputMode="numeric" pattern="[0-9]{6}" />
          </Field>
          <button disabled={pending || codeSeconds === 0} className="btn btn-primary w-full py-3.5">
            {pending && <Loader2 className="size-4 animate-spin" />} Verify code
          </button>
          <button
            type="button"
            disabled={pending || resendSeconds > 0}
            className="btn btn-ghost w-full"
            onClick={() => {
              const fd = new FormData();
              fd.set("email", email);
              start(async () => {
                const res = await requestPasswordResetAction(fd);
                if (res && !res.ok) {
                  toast.error(res.error ?? "Could not resend code.");
                  if (res.retryAfterSeconds) setResendAt(Date.now() + res.retryAfterSeconds * 1000);
                  return;
                }
                toast.success("A new reset code is on its way.");
                setResendAt(Date.now() + (res.retryAfterSeconds ?? 60) * 1000);
                setExpiresAt(res.expiresAt ? Date.parse(res.expiresAt) : Date.now() + 10 * 60 * 1000);
                setNow(Date.now());
              });
            }}
          >
            {resendSeconds > 0 ? `Resend in ${formatCountdown(resendSeconds)}` : "Resend code"}
          </button>
        </form>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const res = await resetPasswordAction(fd);
              if (res && !res.ok) toast.error(res.error ?? "Reset failed.");
            });
          }}
        >
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="code" value={code} />
          <div className="flex items-start gap-3 rounded-2xl border border-success/20 bg-success-soft p-4 text-sm text-success">
            <MailCheck className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">{codeSeconds > 0 ? "Code verified" : "Code expired"}</p>
              <p className="mt-0.5 text-xs opacity-80">
                {codeSeconds > 0
                  ? `Your code is valid for ${formatCountdown(codeSeconds)}. Choose a new password below.`
                  : "This code has expired. Request a new one to continue."}
              </p>
            </div>
          </div>
          {codeSeconds === 0 && (
            <button
              type="button"
              disabled={pending || resendSeconds > 0}
              className="btn btn-ghost w-full"
              onClick={() => {
                const fd = new FormData();
                fd.set("email", email);
                start(async () => {
                  const res = await requestPasswordResetAction(fd);
                  if (res && !res.ok) {
                    toast.error(res.error ?? "Could not resend code.");
                    if (res.retryAfterSeconds) setResendAt(Date.now() + res.retryAfterSeconds * 1000);
                    return;
                  }
                  toast.success("A new reset code is on its way.");
                  setResendAt(Date.now() + (res.retryAfterSeconds ?? 60) * 1000);
                  setExpiresAt(res.expiresAt ? Date.parse(res.expiresAt) : Date.now() + 10 * 60 * 1000);
                  setNow(Date.now());
                  setStage("code");
                });
              }}
            >
              {resendSeconds > 0 ? `Resend in ${formatCountdown(resendSeconds)}` : "Request a new code"}
            </button>
          )}
          <Field label="New password" required>
            <PasswordInput name="password" placeholder="••••••••" />
          </Field>
          <Field label="Confirm new password" required>
            <PasswordInput name="confirmPassword" placeholder="••••••••" />
          </Field>
          <button disabled={pending || codeSeconds === 0} className="btn btn-primary w-full py-3.5">
            {pending && <Loader2 className="size-4 animate-spin" />} Reset password
          </button>
        </form>
      )}
    </div>
  );
}

export function VerifyEmailForm({ email }: { email: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl bg-info-soft p-4 text-sm text-info">
        <MailCheck className="mt-0.5 size-4 shrink-0" />
        We sent a 6-digit verification code to <b className="ml-1">{email}</b>.
      </div>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          start(async () => {
            const res = await verifyEmailAction(fd);
            if (res && !res.ok) toast.error(res.error ?? "Invalid code.");
          });
        }}
      >
        <Field label="Verification code" required>
          <input name="code" className="input-field py-4 text-center text-2xl font-bold tabular tracking-[0.5em]" placeholder="000000" required maxLength={6} />
        </Field>
        <button disabled={pending} className="btn btn-primary w-full py-3.5">
          {pending && <Loader2 className="size-4 animate-spin" />} Verify account
        </button>
      </form>
      <button
        disabled={pending}
        className="btn btn-ghost w-full"
        onClick={() => start(async () => {
          const res = await resendVerificationAction();
          if (res.ok) toast.success("New code sent.");
          else toast.error(res.error ?? "Could not resend.");
        })}
      >
        Resend code
      </button>
      <a href="/dashboard" className="block text-center text-sm text-ink-muted hover:text-ink">Skip for now →</a>
    </div>
  );
}
