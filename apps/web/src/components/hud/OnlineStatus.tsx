import { useOnline, type OnlineMatch } from '../../game/online';
import { useT } from '../../i18n';

/** v0.30: what an online match is waiting for. The HUD renders this ten times a second. */
export function OnlineStatus({
  net,
  behind,
  tick,
  onLeave,
}: {
  net: OnlineMatch;
  behind: number;
  tick: number;
  onLeave: () => void;
}) {
  const t = useT();
  const link = useOnline((s) => s.link);
  const room = useOnline((s) => s.room);
  const total = net.count * 2;
  const text = !room
    ? 'This match has ended: the room is closed'
    : link !== 'on'
      ? 'Connection lost: trying to reconnect…'
      : !net.count
        ? 'Waiting for the other players to load…'
        : behind
          ? t('Catching up with the match: {n}%', { n: Math.floor((tick / total) * 100) })
          : performance.now() - net.heard > 1500
            ? 'Waiting for the server…'
            : null;
  return (
    <>
      {text && (
        <div className="absolute inset-0 z-[5] flex items-center justify-center bg-black/40" data-testid="online-status">
          <div className="panel px-6 py-4 text-center">
            <div className="font-display text-lg font-semibold tracking-wide text-gray-100">{t(text)}</div>
            {(!room || link !== 'on') && (
              <button className="btn mt-3" onClick={onLeave}>
                {t('Main menu')}
              </button>
            )}
          </div>
        </div>
      )}
      {net.desync && (
        <div className="absolute left-1/2 top-2 z-[5] -translate-x-1/2 rounded border border-alert-500/70 bg-alert-500/20 px-3 py-1 text-xs text-red-200">
          {t('The players no longer see the same battle. Leave and start a new match.')}
        </div>
      )}
    </>
  );
}
