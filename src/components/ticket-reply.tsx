"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { replyTicketAction } from "@/actions/account";

export function TicketReplyForm({ reference }: { reference: string }) {
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await replyTicketAction(reference, body);
          if (res.ok) setBody("");
          else toast.error(res.error ?? "Could not send reply.");
        });
      }}
    >
      <textarea
        value={body} onChange={(e) => setBody(e.target.value)} rows={2}
        className="input-field flex-1 resize-none" placeholder="Write a reply…" required minLength={2}
      />
      <button disabled={pending || body.trim().length < 2} className="btn btn-primary shrink-0 px-5 py-3">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        Reply
      </button>
    </form>
  );
}
