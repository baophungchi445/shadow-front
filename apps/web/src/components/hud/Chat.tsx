import { useEffect, useRef, useState } from 'react';
import type { MarkKind } from '@shadow-front/shared-types';
import { MARKS, type GameController } from '../../game/GameController';
import type { HudSnapshot } from '../../game/hudModel';
import { useOnline } from '../../game/online';
import { useT } from '../../i18n';
import { useHud } from '../../stores/hudStore';
import { hex } from '../Icon';

const MAX = 200;
/** A line stays on the battlefield this long (ms); the open chat shows older ones too. */
const FADE = 14_000;

/** v0.31: talking in the room before the match. */
export function RoomChat() {
  const t = useT();
  const { chat, say, you } = useOnline();
  const [text, setText] = useState('');
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight);
  }, [chat]);
  return (
    <section>
      <div className="panel-title mb-2">{t('Chat')}</div>
      <div ref={list} className="h-24 overflow-auto rounded border border-graphite-600 bg-graphite-950 px-2 py-1 text-sm" data-testid="room-chat">
        {chat.map((c) => (
          <div key={c.id} className="break-words text-gray-200">
            <span className={c.from === you ? 'text-mil-400' : 'text-warn-400'}>{c.name}:</span> {c.text}
          </div>
        ))}
      </div>
      <form
        className="mt-1.5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          say(text, false);
          setText('');
        }}
      >
        <input
          className="field min-w-0 flex-1"
          value={text}
          maxLength={MAX}
          placeholder={t('Write to everyone in the room…')}
          data-testid="room-chat-input"
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn">{t('Send')}</button>
      </form>
    </section>
  );
}

/** v0.31: talking during an online match, and the buttons that show the team a place. */
export function MatchChat({ hud, controller }: { hud: HudSnapshot; controller: GameController }) {
  const t = useT();
  const { chat, say } = useOnline();
  const open = useHud((s) => s.chatOpen);
  const setOpen = useHud((s) => s.setChatOpen);
  const menuOpen = useHud((s) => s.menuOpen);
  const [text, setText] = useState('');
  const me = hud.players.find((p) => p.you);
  const allies = hud.players.some((p) => !p.you && !p.isAI && p.team === me?.team);
  const [team, setTeam] = useState(allies);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (menuOpen || open || e.repeat || (e.code !== 'Enter' && e.code !== 'NumpadEnter')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      // Not a click on the button that still has the focus.
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, menuOpen, setOpen]);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight);
  }, [chat, open]);

  const now = performance.now();
  const shown = open ? chat : chat.filter((c) => now - c.time < FADE).slice(-6);
  const aiming = hud.commandMode === 'mark';
  return (
    <div className="absolute bottom-[300px] left-2 flex w-[340px] flex-col gap-1.5" data-testid="match-chat">
      {(open || shown.length > 0) && (
        <div
          ref={list}
          className={`max-h-44 overflow-hidden rounded px-2 py-1 text-[13px] leading-snug ${open ? 'pointer-events-auto overflow-y-auto bg-graphite-950/80' : 'bg-graphite-950/45'}`}
        >
          {shown.map((c) => {
            const p = c.seat === null ? undefined : hud.players[c.seat];
            return (
              <div key={c.id} className="break-words text-gray-100 [text-shadow:0_1px_2px_#000]">
                {c.team && <span className="text-mil-400">[{t('Team only')}] </span>}
                <span className="font-semibold" style={{ color: p ? hex(p.color) : '#ffd04a' }}>
                  {c.name}:
                </span>{' '}
                {c.text}
              </div>
            );
          })}
        </div>
      )}
      {open ? (
        <form
          className="pointer-events-auto flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            say(text, team);
            setText('');
            setOpen(false);
          }}
        >
          <button type="button" className="console-key px-2 py-1 text-xs" onMouseDown={(e) => e.preventDefault()} onClick={() => setTeam(!team)} data-testid="chat-to">
            {t(team ? 'Team only' : 'Everyone')}
          </button>
          <input
            ref={input}
            className="field min-w-0 flex-1 py-1 text-sm"
            value={text}
            maxLength={MAX}
            title={t('Enter: send · Tab: everyone or team · Esc: close')}
            data-testid="chat-input"
            onChange={(e) => setText(e.target.value)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => {
              // The battlefield must not take these for orders.
              e.stopPropagation();
              // Enter and Esc also belong to input methods for Vietnamese, Chinese…
              if (e.nativeEvent.isComposing) return;
              if (e.code === 'Escape') setOpen(false);
              if (e.code === 'Tab') {
                e.preventDefault();
                setTeam(!team);
              }
            }}
          />
        </form>
      ) : (
        <div className="pointer-events-auto flex items-center gap-1 self-start">
          <button className="console-key px-2 py-0.5 text-sm" title={t('Write a message (Enter)')} onClick={() => setOpen(true)} data-testid="chat-open">
            💬
          </button>
          {(Object.keys(MARKS) as MarkKind[]).map((k) => (
            <button
              key={k}
              className={`console-key px-2 py-0.5 text-sm ${aiming && controller.markKind === k ? 'is-on' : ''}`}
              title={t(MARKS[k].button)}
              data-testid={`mark-${k}`}
              onClick={() => controller.aimMark(k)}
            >
              {MARKS[k].icon}
            </button>
          ))}
          {aiming && <span className="rounded bg-graphite-950/70 px-2 text-xs text-warn-400">{t('Click the place on the battlefield or the minimap')}</span>}
        </div>
      )}
    </div>
  );
}
