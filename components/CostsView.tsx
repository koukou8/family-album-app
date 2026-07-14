"use client";

import type { CostSummary } from "@/lib/costs";
import { yen } from "@/lib/costs";
import { participantStyle } from "@/lib/participants";
import { useDetail } from "./DetailContext";

// 費用集計ビュー (spec 3.2「月間・年間の旅行/外食費を振り返れる簡易集計」)。
// past + cost ありのハコを年別・月別に集計。ホーム統計「今年の旅行・外食費」タップで到達する。
// モックのトーン (accent / 900数値 / カード / 月別バー) に沿う。

const SECTION_LABEL: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: ".12em",
  color: "var(--text-faint)",
  margin: "0 2px 12px",
};

const MONTH_LABEL = [
  "1月", "2月", "3月", "4月", "5月", "6月",
  "7月", "8月", "9月", "10月", "11月", "12月",
];

export function CostsView({ summary }: { summary: CostSummary }) {
  const { open } = useDetail();
  const { grandTotal, count, years, maxMonthlyTotal } = summary;

  return (
    <div className="scr screen-pad">
      {/* 見出し */}
      <div style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 27, fontWeight: 900, letterSpacing: "-.01em" }}>
          費用の記録
        </div>
        <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 6 }}>
          旅行・外食などの、ふたりの思い出にかかった費用
        </div>
      </div>

      {/* 総額カード (accent トーン) */}
      <div
        style={{
          background: "var(--accent)",
          borderRadius: 14,
          padding: "20px 20px 18px",
          color: "#fff",
          marginTop: 20,
          marginBottom: 34,
          boxShadow: "0 12px 26px -12px rgba(210,85,59,.6)",
        }}
      >
        <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: ".08em", opacity: 0.9 }}>
          これまでの合計
        </div>
        <div style={{ fontSize: 34, fontWeight: 900, marginTop: 6, letterSpacing: "-.01em" }}>
          ¥{yen(grandTotal)}
        </div>
        <div style={{ fontSize: 12, marginTop: 4, opacity: 0.9 }}>
          記録のあるハコ {count} 件
        </div>
      </div>

      {count === 0 ? (
        <div
          style={{
            border: "1px dashed var(--text-disabled)",
            borderRadius: 12,
            padding: "40px 20px",
            textAlign: "center",
            fontSize: 13,
            color: "var(--text-fainter)",
          }}
        >
          まだ費用の記録がありません。
          <br />
          ハコの「かかった費用」を入力すると集計されます。
        </div>
      ) : (
        years.map((y) => (
          <div key={y.year} style={{ marginBottom: 30 }}>
            {/* 年ヘッダー */}
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                marginBottom: 14,
                padding: "0 2px",
              }}
            >
              <div style={SECTION_LABEL}>{y.year}年</div>
              <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: "-.01em" }}>
                ¥{yen(y.total)}
              </div>
            </div>

            {/* 月別バー + 一覧カード */}
            <div
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                overflow: "hidden",
              }}
            >
              {y.months.map((m, i) => {
                const pct =
                  maxMonthlyTotal > 0
                    ? Math.max(4, Math.round((m.total / maxMonthlyTotal) * 100))
                    : 0;
                return (
                  <div
                    key={m.month}
                    style={{
                      padding: "14px 16px",
                      borderTop: `1px solid ${i === 0 ? "transparent" : "var(--border)"}`,
                    }}
                  >
                    {/* 月ラベル + 月合計 + バー */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 8,
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 700 }}>
                        {MONTH_LABEL[m.month - 1]}
                        <span
                          style={{
                            fontSize: 11,
                            color: "var(--text-fainter)",
                            fontWeight: 600,
                            marginLeft: 6,
                          }}
                        >
                          {m.count}件
                        </span>
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 900 }}>
                        ¥{yen(m.total)}
                      </div>
                    </div>
                    <div
                      style={{
                        height: 7,
                        borderRadius: 4,
                        background: "var(--border-3)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: `${pct}%`,
                          background: "var(--accent)",
                          borderRadius: 4,
                          transition: "width .3s ease",
                        }}
                      />
                    </div>

                    {/* その月のハコ一覧 (タップで詳細) */}
                    <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                      {m.events.map((ev) => {
                        const p = participantStyle(ev.participants);
                        return (
                          <div
                            key={ev.id}
                            onClick={() => open(ev.id)}
                            className="tapscale"
                            style={{
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <div
                              style={{
                                width: 3,
                                height: 26,
                                borderRadius: 3,
                                background: p.color,
                                flex: "none",
                              }}
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: 13.5,
                                  fontWeight: 700,
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {ev.title}
                              </div>
                              <div style={{ fontSize: 11, color: "var(--text-faint)" }}>
                                {ev.dateLabel}
                              </div>
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 700,
                                color: "var(--text-muted)",
                                flex: "none",
                              }}
                            >
                              ¥{yen(ev.cost ?? 0)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
