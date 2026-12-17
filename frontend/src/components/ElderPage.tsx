import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  HeartHandshake,
  PhoneCall,
  Pill,
  Volume2,
  XCircle,
} from "lucide-react";
import { createAlert, createCheckin, performMedicineAction } from "../api";
import { enqueueOfflineAction, flushOfflineQueue, readOfflineQueue } from "../offlineQueue";
import {
  playAlertSentTone,
  playCountdownBeep,
  playReminderChime,
  playSuccessTone,
  speakText,
  unlockAudio,
} from "../audio";
import { ELDER_TRANSLATIONS, localizeMedicineText } from "../i18n";
import type { DemoStateResponse, Language } from "../types";

interface Props {
  state: DemoStateResponse;
  onExitRole: () => void;
}

export function ElderPage({ state, onExitRole }: Props) {
  const [started, setStarted] = useState(false);
  const [lang, setLang] = useState<Language>("en");
  const [now, setNow] = useState(() => new Date());

  // 5-second HELP countdown state
  const [countdown, setCountdown] = useState<number | null>(null);
  const [sendingAlert, setSendingAlert] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const [callDialogOpen, setCallDialogOpen] = useState(false);

  // Check-in feedback
  const [checkinBanner, setCheckinBanner] = useState<string | null>(null);
  const [notWellPromptOpen, setNotWellPromptOpen] = useState(false);
  const [medToast, setMedToast] = useState<string | null>(null);
  const [queuedCount, setQueuedCount] = useState(() => readOfflineQueue().length);
  const [highContrast, setHighContrast] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("sevasathi_elder_contrast") === "1";
  });

  function toggleHighContrast() {
    setHighContrast((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("sevasathi_elder_contrast", next ? "1" : "0");
      }
      return next;
    });
  }

  const t = ELDER_TRANSLATIONS[lang];

  // Track spoken alert IDs and medicine reminder IDs so TTS triggers once per event
  const lastSpokenMedIdRef = useRef<string | null>(null);
  const lastSpokenAcceptedIdRef = useRef<string | null>(null);

  // Flush queued offline actions automatically when connectivity returns
  useEffect(() => {
    const tryFlush = async () => {
      const sent = await flushOfflineQueue();
      setQueuedCount(readOfflineQueue().length);
      if (sent > 0) {
        setSendFailed(false);
      }
    };
    void tryFlush();
    window.addEventListener("online", tryFlush);
    const timer = window.setInterval(() => {
      if (readOfflineQueue().length > 0) {
        void tryFlush();
      }
    }, 10000);
    return () => {
      window.removeEventListener("online", tryFlush);
      window.clearInterval(timer);
    };
  }, []);

  // Live clock tick (every 1s)
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Determine active alert and due medicine
  const activeAlert = useMemo(
    () => state.alerts.find((a) => a.status !== "Resolved" && a.status !== "Cancelled") ?? null,
    [state.alerts]
  );

  const dueMedicine = useMemo(
    () => state.medicines.find((m) => m.status === "due") ?? null,
    [state.medicines]
  );

  const nextMedicine = useMemo(() => {
    return (
      state.medicines.find((m) => m.status === "due") ??
      state.medicines.find((m) => m.status === "upcoming") ??
      state.medicines.find((m) => m.status === "snoozed") ??
      null
    );
  }, [state.medicines]);

  const showSendFailed = sendFailed && !activeAlert;

  // Speak medicine reminder automatically when a medicine becomes due
  useEffect(() => {
    if (!started) return;
    if (dueMedicine && lastSpokenMedIdRef.current !== dueMedicine.id) {
      lastSpokenMedIdRef.current = dueMedicine.id;
      const localized = localizeMedicineText(dueMedicine.name, dueMedicine.instruction, lang);
      playReminderChime();
      speakText(t.medicineSpeakTemplate(localized.name, localized.instruction), lang);
    }
    if (!dueMedicine) {
      lastSpokenMedIdRef.current = null;
    }
  }, [dueMedicine, started, lang, t]);

  // Speak "Help is coming" once when an alert transitions to Accepted
  useEffect(() => {
    if (!started) return;
    if (activeAlert && activeAlert.status === "Accepted") {
      if (lastSpokenAcceptedIdRef.current !== activeAlert.id) {
        lastSpokenAcceptedIdRef.current = activeAlert.id;
        playSuccessTone();
        speakText(t.helpComingSpeak, lang);
      }
    }
  }, [activeAlert, started, lang, t]);

  const submitHelpAlert = useCallback(
    async (trigger: "help_button" | "not_well_checkin") => {
      setSendingAlert(true);
      setSendFailed(false);
      try {
        await createAlert(trigger, false);
        if (started) playAlertSentTone();
      } catch {
        enqueueOfflineAction({ kind: "alert", triggerType: trigger, isTest: false });
        setQueuedCount(readOfflineQueue().length);
        setSendFailed(true);
      } finally {
        setSendingAlert(false);
      }
    },
    [started]
  );

  // 5-second HELP countdown timer
  useEffect(() => {
    if (countdown === null) return;
    playCountdownBeep();
    const timer = window.setTimeout(() => {
      if (countdown <= 1) {
        setCountdown(null);
        void submitHelpAlert("help_button");
      } else {
        setCountdown((prev) => (prev !== null ? prev - 1 : null));
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, submitHelpAlert]);

  function handleStart() {
    unlockAudio();
    setStarted(true);
    playSuccessTone();
  }

  function handlePressHelp() {
    if (countdown !== null || sendingAlert) return;
    setNotWellPromptOpen(false);
    setCountdown(5);
    if (started) {
      speakText(t.countdownSpeak, lang);
    }
  }

  function handleCancelCountdown() {
    setCountdown(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function handleIAmFine(source: "i_am_fine_button" | "checkin_card") {
    setNotWellPromptOpen(false);
    try {
      await createCheckin("well", source, "Elder confirmed well");
      if (started) playSuccessTone();
      setCheckinBanner(t.wellRecorded);
      window.setTimeout(() => setCheckinBanner(null), 5000);
    } catch {
      enqueueOfflineAction({
        kind: "checkin",
        status: "well",
        source,
        note: "Elder confirmed well",
      });
      setQueuedCount(readOfflineQueue().length);
      setSendFailed(true);
    }
  }

  async function handleNotWell() {
    try {
      await createCheckin("not_well", "checkin_card", "Elder reported not well");
    } catch {
      // Even if offline, still offer HELP / call family
    }
    setNotWellPromptOpen(true);
  }

  async function handleMedicineReport(medId: string, action: "taken" | "missed") {
    try {
      await performMedicineAction(medId, action);
      if (started) playSuccessTone();
      setMedToast(action === "taken" ? t.medicineTakenSaved : t.medicineMissedSaved);
      window.setTimeout(() => setMedToast(null), 4000);
    } catch {
      setSendFailed(true);
    }
  }

  async function handleMedicineSnooze() {
    if (!dueMedicine) return;
    try {
      // 1-minute snooze for quick demo testing
      await performMedicineAction(dueMedicine.id, "snooze", 1);
    } catch {
      setSendFailed(true);
    }
  }

  const formattedTime = now.toLocaleTimeString(t.locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const formattedDate = now.toLocaleDateString(t.locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  // Opening "Start" gate to unlock browser audio & speech synthesis
  if (!started) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-xl bg-white text-slate-950 rounded-3xl p-8 sm:p-10 shadow-2xl border-4 border-slate-200 text-center">
          <div className="flex justify-center gap-2 mb-8">
            {(["en", "hi", "bn"] as Language[]).map((code) => (
              <button
                key={code}
                onClick={() => setLang(code)}
                className={`px-5 py-2.5 rounded-full text-lg font-bold border-2 transition-colors cursor-pointer ${
                  lang === code
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200"
                }`}
              >
                {code === "en" ? "English" : code === "hi" ? "हिन्दी" : "বাংলা"}
              </button>
            ))}
          </div>

          <div className="w-20 h-20 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center mx-auto mb-6">
            <Volume2 className="w-11 h-11" />
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold mb-3">{t.startTitle}</h1>
          <p className="text-xl text-slate-700 mb-8 leading-relaxed">{t.startSubtitle}</p>

          <button
            onClick={handleStart}
            className="w-full py-6 rounded-2xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.99] text-white text-3xl font-black tracking-wide shadow-lg cursor-pointer transition-all"
          >
            {t.startButton}
          </button>

          <button
            onClick={onExitRole}
            className="mt-6 text-sm font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
          >
            {t.switchRole}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col justify-between p-4 sm:p-6 select-none relative transition-colors ${
        highContrast ? "bg-slate-950 text-amber-200" : "bg-slate-100 text-slate-950"
      }`}
    >
      {/* Top Row: Language Switch + Tiny Exit Role */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(["en", "hi", "bn"] as Language[]).map((code) => (
            <button
              key={code}
              onClick={() => setLang(code)}
              className={`px-4 py-2.5 rounded-xl text-lg sm:text-xl font-extrabold border-2 transition-all cursor-pointer ${
                lang === code
                  ? "bg-slate-950 text-white border-slate-950 shadow-sm"
                  : "bg-white text-slate-900 border-slate-400 hover:bg-slate-200"
              }`}
            >
              {code === "en" ? "English" : code === "hi" ? "हिन्दी" : "বাংলা"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleHighContrast}
            aria-pressed={highContrast}
            className={`px-3 py-1.5 rounded-full border text-xs font-extrabold cursor-pointer transition-colors ${
              highContrast
                ? "bg-amber-300 text-slate-950 border-amber-200"
                : "bg-white text-slate-800 border-slate-300 hover:bg-slate-200"
            }`}
          >
            {highContrast ? "High Contrast: ON" : "High Contrast"}
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 border border-emerald-400 text-emerald-950 font-bold text-sm">
            <Volume2 className="w-4 h-4" />
            {t.soundOn}
          </span>
          <button
            onClick={onExitRole}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-600 hover:text-slate-950 text-xs font-semibold cursor-pointer"
          >
            {t.switchRole}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="w-full max-w-4xl mx-auto flex-1 flex flex-col justify-center gap-5 my-4">
        {/* Large Date & Time + Next Medicine */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-3xl border-3 border-slate-900 p-6 flex flex-col justify-center shadow-sm">
            <div className="flex items-center gap-2 text-slate-600 font-bold text-lg mb-1">
              <Clock className="w-6 h-6 text-slate-800" />
              <span>{state.elder.name}</span>
            </div>
            <div className="text-5xl sm:text-6xl font-black tracking-tight text-slate-950 leading-none my-1">
              {formattedTime}
            </div>
            <div className="text-2xl font-bold text-slate-700 mt-2">{formattedDate}</div>
          </div>

          <div className="bg-amber-50 rounded-3xl border-3 border-amber-700 p-6 flex flex-col justify-center shadow-sm">
            <div className="flex items-center gap-2 text-amber-950 font-extrabold text-xl mb-2">
              <Pill className="w-7 h-7 text-amber-800" />
              <span>{t.nextMedicineLabel}</span>
            </div>
            {nextMedicine ? (
              <>
                <div className="text-3xl sm:text-4xl font-black text-slate-950">
                  {nextMedicine.scheduled_time}
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {localizeMedicineText(nextMedicine.name, nextMedicine.instruction, lang).name}
                </div>
                <div className="text-lg font-bold text-amber-950 mt-1">
                  {localizeMedicineText(nextMedicine.name, nextMedicine.instruction, lang).instruction}
                </div>
                <div className="grid grid-cols-2 gap-2.5 mt-4">
                  <button
                    onClick={() => handleMedicineReport(nextMedicine.id, "taken")}
                    className="py-3 px-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-lg font-extrabold border-2 border-emerald-950 cursor-pointer"
                  >
                    {t.iHaveTakenIt}
                  </button>
                  <button
                    onClick={() => handleMedicineReport(nextMedicine.id, "missed")}
                    className="py-3 px-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-lg font-extrabold border-2 border-rose-950 cursor-pointer"
                  >
                    {t.iMissedIt}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-2xl font-extrabold text-emerald-900">{t.allMedicinesTaken}</div>
            )}
          </div>
        </div>

        {/* Status Message Banner: "Help is coming" (ONLY after Accepted), "Sent", or "Not sent, please call family" */}
        {showSendFailed && (
          <div className="bg-rose-100 border-4 border-rose-800 rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
            <div>
              <div className="text-3xl font-black text-rose-950">
                {t.statusNotSent}{queuedCount > 0 ? ` (${queuedCount} queued)` : ""}
              </div>
              <div className="text-xl font-bold text-rose-900 mt-1">{t.statusNotSentSub}</div>
            </div>
            <a
              href={`tel:${state.elder.family_phone.replace(/\s+/g, "")}`}
              onClick={() => setCallDialogOpen(true)}
              className="shrink-0 inline-flex items-center gap-3 px-7 py-5 rounded-2xl bg-rose-700 hover:bg-rose-800 text-white text-2xl font-black shadow-lg"
            >
              <PhoneCall className="w-8 h-8" />
              <span>{t.callFamilyButton}</span>
            </a>
          </div>
        )}

        {!showSendFailed && activeAlert && activeAlert.status === "Accepted" && (
          <div className="bg-emerald-700 text-white border-4 border-emerald-950 rounded-3xl p-6 shadow-lg flex items-center gap-4">
            <CheckCircle2 className="w-14 h-14 shrink-0" />
            <div>
              <div className="text-3xl sm:text-4xl font-black">{t.statusHelpComing}</div>
              <div className="text-xl font-bold text-emerald-100 mt-1">
                {t.statusHelpComingBy} {activeAlert.accepted_by_name} ({activeAlert.accepted_by_role})
              </div>
            </div>
          </div>
        )}

        {!showSendFailed && activeAlert && (activeAlert.status === "Created" || activeAlert.status === "Notified") && (
          <div className="bg-blue-800 text-white border-4 border-blue-950 rounded-3xl p-6 shadow-lg space-y-4">
            <div className="flex items-center gap-4">
              <BellRing className="w-12 h-12 shrink-0 animate-pulse" />
              <div>
                <div className="text-3xl sm:text-4xl font-black">{t.statusSent}</div>
                <div className="text-xl font-bold text-blue-100 mt-1">{t.statusSentSub}</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs sm:text-sm font-extrabold">
              <div className="py-2 px-2 rounded-xl bg-white text-blue-950">1. Sent</div>
              <div
                className={`py-2 px-2 rounded-xl ${
                  activeAlert.status === "Notified"
                    ? "bg-white text-blue-950"
                    : "bg-blue-900/60 text-blue-200"
                }`}
              >
                2. Notified
              </div>
              <div className="py-2 px-2 rounded-xl bg-blue-900/60 text-blue-200">3. Help Coming</div>
            </div>
          </div>
        )}

        {checkinBanner && (
          <div className="bg-emerald-100 border-3 border-emerald-700 text-emerald-950 rounded-2xl px-6 py-4 text-2xl font-extrabold text-center">
            {checkinBanner}
          </div>
        )}

        {medToast && (
          <div className="bg-teal-100 border-3 border-teal-700 text-teal-950 rounded-2xl px-6 py-4 text-2xl font-extrabold text-center">
            {medToast}
          </div>
        )}

        {/* Very Large Red HELP and Green I AM FINE Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <button
            onClick={handlePressHelp}
            disabled={sendingAlert}
            className="min-h-[180px] sm:min-h-[210px] rounded-3xl bg-red-600 hover:bg-red-700 active:scale-[0.98] border-4 border-red-950 text-white shadow-xl flex flex-col items-center justify-center gap-3 p-6 cursor-pointer transition-all"
          >
            <AlertTriangle className="w-16 h-16 sm:w-20 sm:h-20 stroke-[2.5]" />
            <span className="text-4xl sm:text-5xl font-black tracking-wide">{t.helpButton}</span>
            <span className="text-xl font-bold text-red-100">{t.helpSub}</span>
          </button>

          <button
            onClick={() => handleIAmFine("i_am_fine_button")}
            className="min-h-[180px] sm:min-h-[210px] rounded-3xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] border-4 border-emerald-950 text-white shadow-xl flex flex-col items-center justify-center gap-3 p-6 cursor-pointer transition-all"
          >
            <CheckCircle2 className="w-16 h-16 sm:w-20 sm:h-20 stroke-[2.5]" />
            <span className="text-4xl sm:text-5xl font-black tracking-wide">{t.fineButton}</span>
            <span className="text-xl font-bold text-emerald-100">{t.fineSub}</span>
          </button>
        </div>

        {/* Daily Check-in: "Are you well today?" with "I am well" and "Not well" */}
        <div className="bg-white rounded-3xl border-3 border-slate-900 p-6 shadow-sm">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <HeartHandshake className="w-10 h-10 text-teal-700 shrink-0" />
              <span className="text-2xl sm:text-3xl font-black text-slate-950">
                {t.checkinQuestion}
              </span>
            </div>
            <div className="flex flex-wrap gap-3 w-full md:w-auto">
              <button
                onClick={() => handleIAmFine("checkin_card")}
                className="flex-1 md:flex-none px-7 py-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-2xl font-extrabold border-2 border-emerald-950 cursor-pointer"
              >
                {t.iAmWell}
              </button>
              <button
                onClick={handleNotWell}
                className="flex-1 md:flex-none px-7 py-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-2xl font-extrabold border-2 border-amber-900 cursor-pointer"
              >
                {t.notWell}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer emergency note */}
      <div className="text-center text-base sm:text-lg font-bold text-slate-700">
        {t.emergencyFooter}
      </div>

      {/* 5-Second HELP Countdown Modal */}
      {countdown !== null && (
        <div className="fixed inset-0 z-50 bg-red-950/95 text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="text-3xl sm:text-4xl font-extrabold mb-6">{t.countdownTitle}</div>
          <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center mb-10">
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 200 200">
              <circle
                cx="100"
                cy="100"
                r="84"
                fill="#dc2626"
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="14"
              />
              <circle
                cx="100"
                cy="100"
                r="84"
                fill="none"
                stroke="#ffffff"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 84}
                strokeDashoffset={(2 * Math.PI * 84 * (5 - countdown)) / 5}
                className="transition-all duration-500"
              />
            </svg>
            <span className="relative text-8xl font-black">{countdown}</span>
          </div>
          <button
            onClick={handleCancelCountdown}
            className="w-full max-w-md py-7 rounded-3xl bg-white hover:bg-slate-100 text-slate-950 text-4xl font-black border-4 border-slate-900 shadow-2xl flex items-center justify-center gap-3 cursor-pointer"
          >
            <XCircle className="w-11 h-11 text-red-700" />
            <span>{t.cancelButton}</span>
          </button>
        </div>
      )}

      {/* "Not well" -> Offer HELP Modal */}
      {notWellPromptOpen && countdown === null && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 flex items-center justify-center p-6">
          <div className="w-full max-w-xl bg-white rounded-3xl border-4 border-slate-950 p-8 text-center shadow-2xl">
            <AlertTriangle className="w-16 h-16 text-amber-600 mx-auto mb-4" />
            <p className="text-2xl sm:text-3xl font-black text-slate-950 mb-8 leading-snug">
              {t.notWellOfferHelp}
            </p>
            <div className="flex flex-col gap-4">
              <button
                onClick={handlePressHelp}
                className="w-full py-6 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-3xl font-black border-3 border-red-950 cursor-pointer"
              >
                {t.sendHelpNow}
              </button>
              <button
                onClick={() => setNotWellPromptOpen(false)}
                className="w-full py-5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-950 text-2xl font-bold border-2 border-slate-400 cursor-pointer"
              >
                {t.okayForNow}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Medicine Time Reminder Overlay */}
      {dueMedicine && countdown === null && (
        <div className="fixed inset-0 z-40 bg-amber-950/90 flex items-center justify-center p-6">
          <div className="w-full max-w-2xl bg-white rounded-3xl border-4 border-amber-700 p-8 text-center shadow-2xl">
            <div className="w-20 h-20 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto mb-4">
              <Pill className="w-12 h-12" />
            </div>
            <div className="text-2xl font-extrabold text-amber-800 uppercase tracking-wide mb-2">
              {t.medicineReminderTitle} • {dueMedicine.scheduled_time}
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-950 mb-2">
              {localizeMedicineText(dueMedicine.name, dueMedicine.instruction, lang).name}
            </h2>
            <p className="text-2xl font-bold text-slate-700 mb-8">
              {localizeMedicineText(dueMedicine.name, dueMedicine.instruction, lang).instruction}
            </p>

            <div className="flex flex-col gap-4">
              <button
                onClick={() => handleMedicineReport(dueMedicine.id, "taken")}
                className="w-full py-6 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-3xl font-black border-3 border-emerald-950 shadow-lg cursor-pointer"
              >
                {t.iHaveTakenIt}
              </button>
              <button
                onClick={handleMedicineSnooze}
                className="w-full py-5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-950 text-2xl font-extrabold border-2 border-slate-500 cursor-pointer"
              >
                {t.remindMeLater}
              </button>
              <button
                onClick={() => handleMedicineReport(dueMedicine.id, "missed")}
                className="w-full py-4 rounded-2xl bg-rose-100 hover:bg-rose-200 text-rose-950 text-2xl font-extrabold border-2 border-rose-700 cursor-pointer"
              >
                {t.iMissedIt}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Call Family helper modal for desktop browsers without tel: handler */}
      {callDialogOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white rounded-3xl border-4 border-slate-900 p-7 text-center">
            <PhoneCall className="w-14 h-14 text-rose-700 mx-auto mb-3" />
            <h3 className="text-2xl font-black mb-2">{t.callFamilyButton}</h3>
            <p className="text-xl font-bold text-slate-800 mb-1">{state.elder.family_name}</p>
            <p className="text-3xl font-black text-rose-700 mb-6">{state.elder.family_phone}</p>
            <button
              onClick={() => setCallDialogOpen(false)}
              className="w-full py-4 rounded-2xl bg-slate-900 text-white text-xl font-bold cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
