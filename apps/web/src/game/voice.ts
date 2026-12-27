import { UNITS } from '@shadow-front/game-data';
import type { FactionId, UnitTypeId } from '@shadow-front/shared-types';
import { pitchOf } from './audio';

/**
 * v0.30: soldiers answer when they are selected or ordered, and an announcer reads the important messages.
 * Uses the voices of the browser / system; a nation without a voice in its language answers in English.
 */
export type Said = 'select' | 'move' | 'attack';
type Crew = 'soldier' | 'vehicle' | 'air' | 'sea';
type Lang = 'en' | 'ru' | 'zh' | 'fr' | 'vi';
type Lines = Record<Said, string[]> & Record<Crew, string[]>;

const LINES: Record<Lang, Lines> = {
  en: {
    select: ['Yes, sir?', 'Ready.', 'Awaiting orders.'],
    soldier: ['Reporting for duty.', 'Squad ready.'],
    vehicle: ['Engine running.', 'Crew ready.'],
    air: ['Pilot here.', 'Ready for take-off.'],
    sea: ['Captain speaking.', 'All hands ready.'],
    move: ['Moving out.', 'On our way.', 'Roger that.', 'Understood.'],
    attack: ['Engaging!', 'Open fire!', 'Target in sight!', 'Attack!'],
  },
  ru: {
    select: ['Слушаю!', 'Готов!', 'Жду приказа.'],
    soldier: ['Боец готов!', 'Отделение готово!'],
    vehicle: ['Экипаж готов.', 'Машина на ходу.'],
    air: ['Пилот на связи.', 'К взлёту готов.'],
    sea: ['Капитан слушает.', 'Команда готова.'],
    move: ['Выдвигаемся!', 'Есть!', 'Так точно!', 'Выполняю.'],
    attack: ['Огонь!', 'В атаку!', 'Цель вижу!', 'Ура!'],
  },
  zh: {
    select: ['到！', '准备就绪。', '请指示。'],
    soldier: ['战士报到！', '全班就位。'],
    vehicle: ['车组就位。', '引擎正常。'],
    air: ['飞行员就位。', '准备起飞。'],
    sea: ['舰长收到。', '全舰就位。'],
    move: ['是！', '收到，出发。', '马上到。', '明白。'],
    attack: ['开火！', '进攻！', '发现目标！', '冲啊！'],
  },
  fr: {
    select: ['Oui, mon commandant ?', 'Prêt.', "J'attends les ordres."],
    soldier: ['Soldat au rapport !', 'Section prête.'],
    vehicle: ['Équipage prêt.', 'Moteur en marche.'],
    air: ['Pilote à l’écoute.', 'Prêt à décoller.'],
    sea: ['Ici le capitaine.', 'Équipage paré.'],
    move: ['En avant !', 'Bien reçu.', 'On y va.', 'À vos ordres.'],
    attack: ['Feu !', 'À l’attaque !', 'Cible en vue !', 'Chargez !'],
  },
  vi: {
    select: ['Có mặt!', 'Sẵn sàng!', 'Xin chờ lệnh!'],
    soldier: ['Chiến sĩ có mặt!', 'Tiểu đội sẵn sàng!'],
    vehicle: ['Kíp xe sẵn sàng!', 'Xe đã nổ máy!'],
    air: ['Phi công nghe rõ!', 'Sẵn sàng cất cánh!'],
    sea: ['Thuyền trưởng nghe!', 'Toàn tàu sẵn sàng!'],
    move: ['Rõ!', 'Tiến lên!', 'Xuất phát!', 'Rõ, lên đường!'],
    attack: ['Bắn!', 'Xung phong!', 'Đã thấy mục tiêu!', 'Tấn công!'],
  },
};

/** The voices to look for, best first. */
const NATION_LANG: Partial<Record<FactionId, string>> = {
  usa: 'en-US',
  uk: 'en-GB',
  russia: 'ru-RU',
  china: 'zh-CN',
  france: 'fr-FR',
  vietnam: 'vi-VN',
};

/** Messages the announcer reads out; the rest stays on screen only. */
const ANNOUNCED = new Set([
  'Our base is under attack!',
  'Radar online: the whole map is visible',
  'Radar has no power: build more power plants',
  'An extractor has used up its ore: build another at a new field',
  'Insufficient credits',
]);

const crewOf = (type: UnitTypeId): Crew => {
  const c = UNITS[type].category;
  return c === 'infantry' ? 'soldier' : c === 'air' ? 'air' : c === 'naval' ? 'sea' : 'vehicle';
};

/** The best voice for a language tag; the exact country first, a voice on this computer before one online. */
export function pickVoice(voices: SpeechSynthesisVoice[], tag: string): SpeechSynthesisVoice | null {
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
  const want = tag.toLowerCase();
  const same = voices.filter((v) => norm(v).slice(0, 2) === want.slice(0, 2));
  const score = (v: SpeechSynthesisVoice) => (norm(v) === want ? 2 : 0) + (v.localService ? 1 : 0);
  return same.sort((a, b) => score(b) - score(a))[0] ?? null;
}

export class Voices {
  /** 0..1 */
  volume = 0.8;
  /** Language of the announcer (the UI language) and its translator. */
  language = 'en';
  translate: (text: string) => string = (s) => s;
  /** Radio clicks around a line. */
  onRadio: ((on: boolean) => void) | null = null;
  /** What was said last (for tests and debugging). */
  last: { text: string; lang: string } | null = null;
  private lastLine = '';
  private lastTime = -1e9;
  private lastNews = new Map<string, number>();
  private announcing = false;

  private get synth(): SpeechSynthesis | null {
    return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  }

  /** A unit of `faction` answers. Selecting never cuts off a line; an order does. */
  answer(said: Said, type: UnitTypeId, faction: FactionId): void {
    const synth = this.synth;
    if (!synth || this.volume <= 0 || this.announcing) return;
    const now = performance.now();
    if (now - this.lastTime < (said === 'select' ? 1100 : 600)) return;
    if (synth.speaking) {
      if (said === 'select') return;
      synth.cancel();
    }
    this.lastTime = now;
    const voices = synth.getVoices();
    const tag = NATION_LANG[faction] ?? 'en-US';
    const own = pickVoice(voices, tag);
    const lang = (own ? tag.slice(0, 2) : 'en') as Lang;
    const set = LINES[lang];
    const pool = (said === 'select' ? [...set.select, ...set[crewOf(type)]] : set[said]).filter((l) => l !== this.lastLine);
    const line = (this.lastLine = pool[Math.floor(Math.random() * pool.length)]);
    // Every unit type has its own voice; vehicle crews sound deeper than soldiers.
    const deep = crewOf(type) === 'soldier' ? 1 : 0.86;
    this.say(line, own ?? pickVoice(voices, 'en-US'), own ? tag : 'en-US', 1.18, pitchOf(type) * deep);
  }

  /** Reads an important message, in the UI language when there is a voice for it, else in English. */
  announce(text: string): void {
    const synth = this.synth;
    if (!synth || this.volume <= 0 || !ANNOUNCED.has(text)) return;
    const now = performance.now();
    if (now - (this.lastNews.get(text) ?? -1e9) < 15000) return;
    this.lastNews.set(text, now);
    const voices = synth.getVoices();
    const tag = this.language === 'vi' ? 'vi-VN' : 'en-US';
    const own = pickVoice(voices, tag);
    synth.cancel();
    this.announcing = true;
    this.say(own ? this.translate(text) : text, own ?? pickVoice(voices, 'en-US'), own ? tag : 'en-US', 1.05, 1);
  }

  stop(): void {
    this.announcing = false;
    this.synth?.cancel();
  }

  private say(text: string, voice: SpeechSynthesisVoice | null, lang: string, rate: number, pitch: number): void {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice?.lang ?? lang;
    u.rate = rate;
    u.pitch = pitch;
    u.volume = this.volume;
    u.onstart = () => this.onRadio?.(true);
    u.onend = () => {
      this.announcing = false;
      this.onRadio?.(false);
    };
    u.onerror = () => {
      this.announcing = false;
    };
    this.last = { text, lang: u.lang };
    this.synth?.speak(u);
  }
}
