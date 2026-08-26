"use client";

// محرّك أصوات خفيف لمتجر آن.
// يعتمد على Web Audio API فقط — بلا ملفات صوت خارجية.
// كل الأصوات نغمات مُولّدة برمجيًا، فلا يزيد حجم النشر ولا يوجد طلبات شبكة.

type SoundName =
  | "startup" // صوت افتتاحي عند فتح البرنامج
  | "success" // نجاح أي عملية: إضافة/تعديل/حفظ/دفعة
  | "error" // فشل أي عملية
  | "click"; // نقرة/تفاعل عام (اختياري)

type Tone = {
  freq: number; // التردد بالهرتز
  start: number; // بداية النغمة بالثواني (نسبةً لبداية التشغيل)
  duration: number; // مدة النغمة بالثواني
  type?: OscillatorType; // شكل الموجة
  gain?: number; // شدّة الصوت (0..1)
};

// تعريف كل صوت كسلسلة نغمات.
const RECIPES: Record<SoundName, Tone[]> = {
  // نغمة صاعدة لطيفة عند الافتتاح.
  startup: [
    { freq: 523.25, start: 0.0, duration: 0.16, gain: 0.16 }, // C5
    { freq: 659.25, start: 0.12, duration: 0.16, gain: 0.16 }, // E5
    { freq: 783.99, start: 0.24, duration: 0.22, gain: 0.18 }, // G5
  ],
  // نغمتان صاعدتان قصيرتان: بيب نجاح.
  success: [
    { freq: 880.0, start: 0.0, duration: 0.09, gain: 0.16 }, // A5
    { freq: 1174.66, start: 0.09, duration: 0.12, gain: 0.16 }, // D6
  ],
  // نغمتان هابطتان بموجة مربّعة: تنبيه خطأ.
  error: [
    { freq: 311.13, start: 0.0, duration: 0.16, type: "square", gain: 0.12 }, // Eb4
    { freq: 233.08, start: 0.16, duration: 0.22, type: "square", gain: 0.12 }, // Bb3
  ],
  // بيب واحد قصير للنقر العام.
  click: [{ freq: 660.0, start: 0.0, duration: 0.05, gain: 0.1 }],
};

let audioContext: AudioContext | null = null;
let unlocked = false;
let mutedState = false;

const MUTE_STORAGE_KEY = "an-store:sound-muted";

function isBrowser() {
  return typeof window !== "undefined";
}

// قراءة تفضيل الكتم المحفوظ (إن وُجد).
function readMutedPreference(): boolean {
  if (!isBrowser()) return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function ensureContext(): AudioContext | null {
  if (!isBrowser()) return null;
  if (audioContext) return audioContext;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioContext = new Ctor();
  } catch {
    audioContext = null;
  }
  return audioContext;
}

// يُستدعى مرة واحدة عند أول تفاعل من المستخدم (نقرة/لمسة/زر).
// المتصفحات تمنع الصوت قبل أي تفاعل، لذا نفتح السياق هنا.
export function unlockAudio(): void {
  if (unlocked) return;
  mutedState = readMutedPreference();
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }
  unlocked = true;
}

export function isMuted(): boolean {
  return mutedState;
}

export function setMuted(next: boolean): void {
  mutedState = next;
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, next ? "1" : "0");
  } catch {
    // تجاهل: التخزين قد يكون معطّلًا.
  }
}

export function toggleMuted(): boolean {
  setMuted(!mutedState);
  return mutedState;
}

// تشغيل صوت باسمه. آمن للاستدعاء في أي مكان: لا يرمي أخطاء أبدًا.
export function playSound(name: SoundName): void {
  if (mutedState) return;
  if (!isBrowser()) return;
  const ctx = ensureContext();
  if (!ctx) return;

  // إن لم يُفتح السياق بعد (قبل أول تفاعل) نحاول فتحه بهدوء.
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }

  const recipe = RECIPES[name];
  const now = ctx.currentTime;

  for (const tone of recipe) {
    try {
      const oscillator = ctx.createOscillator();
      const amp = ctx.createGain();
      oscillator.type = tone.type ?? "sine";
      oscillator.frequency.value = tone.freq;

      const peak = tone.gain ?? 0.15;
      const startAt = now + tone.start;
      const endAt = startAt + tone.duration;

      // مغلّف بسيط لتفادي طقطقة البداية والنهاية.
      amp.gain.setValueAtTime(0.0001, startAt);
      amp.gain.exponentialRampToValueAtTime(peak, startAt + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, endAt);

      oscillator.connect(amp);
      amp.connect(ctx.destination);
      oscillator.start(startAt);
      oscillator.stop(endAt + 0.02);
    } catch {
      // تجاهل أي فشل في نغمة مفردة.
    }
  }
}

// اختصارات مقروءة للاستخدام في الواجهة.
export const sound = {
  startup: () => playSound("startup"),
  success: () => playSound("success"),
  error: () => playSound("error"),
  click: () => playSound("click"),
};
