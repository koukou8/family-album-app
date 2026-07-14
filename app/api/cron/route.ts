import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/lib/data";
import { anniversaryEvents, yearsAgo } from "@/lib/anniversary";
import { dueReminders, reminderOffsetLabel } from "@/lib/reminders";
import { sendPushToAll, vapidConfigured, type PushPayload } from "@/lib/push";
import type { PushSubscriptionRecord } from "@/lib/data/types";

// 通知バッチ (Vercel Cron / Cloudflare Cron Triggers 想定)。
//
// 毎朝 8:00 JST に実行する想定。vercel.json 例:
//   { "crons": [ { "path": "/api/cron", "schedule": "0 23 * * *" } ] }  (UTC 23:00 = JST 08:00)
// 実運用では ?key=CRON_SECRET を付けて呼ぶ (Vercel Cron はヘッダ or クエリで保護)。
//
// 処理:
//  1) リマインド抽出: reminder_minutes を持つ upcoming events のうち、
//     (starts_at - minutes) が実行ウィンドウ内に入るもの。
//  2) 「◯年前の今日」抽出: past events で 基準日と同月日・過去年のもの。
//  3) 購読があれば web-push で送信。無ければ送信スキップ。
//  4) 抽出結果 (件数・タイトル・種別) を JSON で返す (dev 検証用にロジックが可視化される)。
//
// クエリ:
//  ?now=ISO       … 基準時刻を差し込む (dev 検証。既定は現在時刻)
//  ?windowMinutes … リマインドの実行ウィンドウ幅 (分)。既定 1440 (毎朝バッチ)
//  ?key=...        … CRON_SECRET と一致必須 (env に CRON_SECRET がある場合のみ検証)
//  ?send=1        … 明示的に送信を試みる (既定は購読があれば送信)。send=0 で抽出のみ。

export const dynamic = "force-dynamic";

const APP_URL = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "";

function hakoUrl(): string {
  // ハコ詳細は URL を持たない (オーバーレイ)。ホームを開けば「◯年前の今日」カード/週予定に辿れる。
  return APP_URL ? `${APP_URL}/` : "/";
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);

  // ---- 簡易保護: CRON_SECRET があれば一致必須 ----
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const key = url.searchParams.get("key");
    const auth = req.headers.get("authorization");
    const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : undefined;
    if (key !== secret && bearer !== secret) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  }

  const nowParam = url.searchParams.get("now");
  const nowIso = nowParam ? new Date(nowParam).toISOString() : new Date().toISOString();
  const windowMinutes = Number(url.searchParams.get("windowMinutes") ?? 24 * 60);
  const sendParam = url.searchParams.get("send");

  const store = getStore();
  let events;
  try {
    events = await store.listEvents();
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: "listEvents failed", message: (e as Error).message },
      { status: 500 }
    );
  }

  // ---- 1) リマインド抽出 ----
  const reminderHits = dueReminders(events, nowIso, windowMinutes);
  const reminders = reminderHits.map((h) => ({
    id: h.event.id,
    title: h.event.title,
    kind: "reminder" as const,
    participants: h.event.participants,
    startsAt: h.event.startsAt,
    minutes: h.minutes,
    offsetLabel: reminderOffsetLabel(h.minutes),
    fireAt: h.fireAtIso,
  }));

  // ---- 2) 「◯年前の今日」抽出 ----
  const anniHits = anniversaryEvents(events, nowIso);
  const anniversaries = anniHits.map((e) => ({
    id: e.id,
    title: e.title,
    kind: "anniversary" as const,
    participants: e.participants,
    startsAt: e.startsAt,
    yearsAgo: yearsAgo(e, nowIso),
  }));

  // ---- 3) 送信 (購読があれば) ----
  let subscriptions: PushSubscriptionRecord[] = [];
  try {
    subscriptions = await store.listPushSubscriptions();
  } catch {
    subscriptions = [];
  }

  const shouldSend = sendParam !== "0";
  const payloads: PushPayload[] = [];
  if (shouldSend) {
    for (const r of reminders) {
      payloads.push({
        title: `まもなく: ${r.title}`,
        body: `${r.offsetLabel}のリマインド (${r.startsAt.slice(0, 16).replace("T", " ")})`,
        tag: `reminder-${r.id}-${r.minutes}`,
        data: { url: hakoUrl(), eventId: r.id, kind: "reminder" },
      });
    }
    for (const a of anniversaries) {
      payloads.push({
        title: `${a.yearsAgo}年前の今日`,
        body: `${a.title} — ひらいて振り返る`,
        tag: `anniversary-${a.id}`,
        data: { url: hakoUrl(), eventId: a.id, kind: "anniversary" },
      });
    }
  }

  let send = {
    attempted: false,
    sent: 0,
    failed: 0,
    skipped: true as boolean,
    cleanedUp: 0,
  };

  if (shouldSend && payloads.length > 0) {
    send.attempted = true;
    let totalSent = 0;
    let totalFailed = 0;
    let skipped = true;
    const goneAll = new Set<string>();
    for (const payload of payloads) {
      const r = await sendPushToAll(subscriptions, payload);
      totalSent += r.sent;
      totalFailed += r.failed;
      if (!r.skipped) skipped = false;
      r.goneEndpoints.forEach((ep) => goneAll.add(ep));
    }
    // 失効した購読をクリーンアップ。
    for (const ep of goneAll) {
      try {
        await store.deletePushSubscription(ep);
      } catch {
        // ignore
      }
    }
    send = {
      attempted: true,
      sent: totalSent,
      failed: totalFailed,
      skipped,
      cleanedUp: goneAll.size,
    };
  }

  return NextResponse.json({
    ok: true,
    now: nowIso,
    windowMinutes,
    vapidConfigured: vapidConfigured(),
    subscriptions: subscriptions.length,
    counts: {
      reminders: reminders.length,
      anniversaries: anniversaries.length,
    },
    reminders,
    anniversaries,
    send,
  });
}
