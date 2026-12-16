"use client";

import { useEffect, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { OrderMessage, UserRole } from "@/lib/types";
import { formatDateTime } from "@/lib/format";

export function OrderChat({
  orderId,
  currentUserId,
  currentRole,
}: {
  orderId: string;
  currentUserId: string;
  currentRole: UserRole;
}) {
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    supabase
      .from("order_messages")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (data) setMessages(data as OrderMessage[]);
      });

    const channel = supabase
      .channel(`order-chat-${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_messages",
          filter: `order_id=eq.${orderId}`,
        },
        (payload) => {
          const msg = payload.new as OrderMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || sending) return;

    setSending(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("order_messages")
      .insert({
        order_id: orderId,
        sender_id: currentUserId,
        sender_role: currentRole,
        body: trimmed,
      })
      .select()
      .single();

    if (!error && data) {
      setMessages((prev) =>
        prev.some((m) => m.id === data.id) ? prev : [...prev, data as OrderMessage]
      );
      setBody("");
    }
    setSending(false);
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
        <MessageCircle className="w-4 h-4 text-[#05A845]" />
        <h3 className="font-bold text-sm text-slate-900">
          In-App Order Chat (Gate &amp; Freshness Notes)
        </h3>
      </div>

      <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
        {messages.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No messages yet. Share gate landmarks, arrival updates, or packing notes here.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === currentUserId;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs ${
                    mine
                      ? "bg-[#05A845] text-white"
                      : "bg-slate-100 text-slate-800"
                  }`}
                >
                  <span className="block text-[10px] font-bold uppercase opacity-75 mb-0.5">
                    {m.sender_role}
                  </span>
                  <p>{m.body}</p>
                </div>
                <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                  {formatDateTime(m.created_at)}
                </span>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Message buyer, farm, or rider..."
          className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#05A845]"
        />
        <button
          type="submit"
          disabled={sending || !body.trim()}
          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#05A845] hover:bg-[#047430] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </form>
    </div>
  );
}
