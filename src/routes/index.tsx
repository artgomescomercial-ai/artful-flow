import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { TodayTab } from "@/components/tabs/TodayTab";
import { VoiceTab } from "@/components/tabs/VoiceTab";
import { WeekTab } from "@/components/tabs/WeekTab";
import { BankTab } from "@/components/tabs/BankTab";
import { PlansTab } from "@/components/tabs/PlansTab";
import { DietTab } from "@/components/tabs/DietTab";

type TabKey = "hoje" | "voz" | "dieta" | "semana" | "banco" | "planos";

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "hoje", label: "Hoje", icon: "☀️" },
  { key: "voz", label: "A Voz", icon: "✨" },
  { key: "dieta", label: "Dieta", icon: "🥗" },
  { key: "semana", label: "Semana", icon: "📅" },
  { key: "banco", label: "Banco", icon: "📚" },
  { key: "planos", label: "Planos", icon: "🎯" },
];


export const Route = createFileRoute("/")({
  component: App,
});

function App() {
  return <AuthGate><Tracker /></AuthGate>;
}

function Tracker() {
  const [tab, setTab] = useState<TabKey>("hoje");
  const [autoVoice, setAutoVoice] = useState(false);

  const goVoice = () => {
    setAutoVoice(true);
    setTab("voz");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-2xl px-4 pb-28 pt-6">
        {tab === "hoje" && <TodayTab onOpenVoice={goVoice} />}
        {tab === "voz" && <VoiceTab autoGenerate={autoVoice} />}
        {tab === "dieta" && <DietTab />}
        {tab === "semana" && <WeekTab />}
        {tab === "banco" && <BankTab />}
        {tab === "planos" && <PlansTab />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-6">

          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => { if (t.key !== "voz") setAutoVoice(false); setTab(t.key); }}
                className={`flex flex-col items-center justify-center gap-1 py-3 text-xs transition-colors ${
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span className="text-base leading-none">{t.icon}</span>
                <span className={active ? "font-semibold" : ""}>{t.label}</span>
              </button>
            );
          })}
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </nav>
    </div>
  );
}
