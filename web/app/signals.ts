import type { RealtimeChannel } from "@supabase/supabase-js";
declare global {
  interface Window {
    smartSignals?: (topic: string | undefined, refresh: () => void) => void;
    smartMessageSent?: (topic: string) => void;
  }
}
// Only broadcast a refresh hint. The JWT-protected API still checks every read.
export async function connectSignals() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  let active: string | undefined,
    channel: RealtimeChannel | undefined,
    last = 0;
  window.smartSignals = (topic, refresh) => {
    if (active === topic) return;
    if (channel) void client.removeChannel(channel);
    active = topic;
    if (!topic) return;
    channel = client
      .channel(topic)
      .on("broadcast", { event: "refresh" }, () => {
        if (Date.now() - last > 500) {
          last = Date.now();
          refresh();
        }
      })
      .subscribe();
  };
  window.smartMessageSent = (topic) => {
    if (channel && topic === active)
      void channel.send({ type: "broadcast", event: "refresh", payload: {} });
  };
}
