import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createTicketAction } from "@/actions/account";
import { PageHeader, Card } from "@/components/ui";
import { ActionForm, Field, SubmitButton } from "@/components/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "New support ticket" };

const CATEGORIES = [
  ["card_selling", "Gift card selling"],
  ["card_buying", "Gift card buying"],
  ["wallet", "Wallet"],
  ["deposit", "Deposit"],
  ["withdrawal", "Withdrawal"],
  ["account_security", "Account security"],
  ["referral", "Referral"],
  ["other", "Other"],
];

export default async function NewTicketPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireUser("/dashboard/support");
  const sp = await searchParams;

  async function create(fd: FormData) {
    "use server";
    const res = await createTicketAction(fd);
    if (res.ok && res.reference) redirect(`/dashboard/support/${res.reference}`);
    return res;
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Open a support ticket" description="Include your transaction reference for the fastest resolution." />
      <Card>
        <ActionForm action={create} className="space-y-5">
          <Field label="Category" required>
            <select name="category" className="input-field" required>
              {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Subject" required>
            <input name="subject" className="input-field" placeholder="Brief summary of your issue" required minLength={5} />
          </Field>
          <Field label="Transaction reference (optional)">
            <input name="relatedReference" defaultValue={sp.ref ?? ""} className="input-field font-mono" placeholder="SELL-… / BUY-…" />
          </Field>
          <Field label="Describe the issue" required>
            <textarea name="body" rows={6} className="input-field resize-none" placeholder="Give us as much detail as possible…" required minLength={10} />
          </Field>
          <SubmitButton className="btn btn-primary w-full py-3.5">Submit ticket</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
