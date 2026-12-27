import { useEffect } from 'react';
import { useApp } from '../stores/appStore';
import { music } from '../game/music';
import { MainMenu } from '../pages/MainMenu';
import { SkirmishSetup } from '../pages/SkirmishSetup';
import { CampaignPage } from '../pages/CampaignPage';
import { ProfilePage } from '../pages/ProfilePage';
import { GamePage } from '../pages/GamePage';
import { ResultsPage } from '../pages/ResultsPage';
import { ArmyPage } from '../pages/ArmyPage';
import { SettingsPage } from '../pages/InfoPages';
import { OnlinePage } from '../pages/OnlinePage';
import { invitedRoom, wasOnline } from '../game/online';
import { SavesPage } from '../pages/SavesPage';
import { MapEditor } from '../pages/MapEditor';
import { ReplaysPage } from '../pages/ReplaysPage';
import { ReplayPage } from '../pages/ReplayPage';

export function App() {
  const screen = useApp((s) => s.screen);
  const match = useApp((s) => s.match);
  const saved = useApp((s) => s.saved);
  const replay = useApp((s) => s.replay);
  const musicVolume = useApp((s) => s.settings.musicVolume);

  // Background music: unlocked by the first user gesture (autoplay policy), mood follows the screen.
  useEffect(() => {
    const unlock = () => music.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);
  useEffect(() => music.setVolume(musicVolume), [musicVolume]);
  // Development-only hook for automated browser checks.
  if (import.meta.env.DEV) (window as unknown as { __music?: typeof music }).__music = music;
  useEffect(() => music.play(screen === 'game' || screen === 'replay' ? 'battle' : 'menu'), [screen]);
  // An invitation link, or a reload in the middle of an online match.
  useEffect(() => {
    if (invitedRoom() || wasOnline()) useApp.getState().go('online');
  }, []);
  switch (screen) {
    case 'menu':
      return <MainMenu />;
    case 'skirmish':
      return <SkirmishSetup />;
    case 'saves':
      return <SavesPage />;
    case 'campaign':
      return <CampaignPage />;
    case 'profile':
      return <ProfilePage />;
    case 'army':
      return <ArmyPage />;
    case 'settings':
      return <SettingsPage />;
    case 'online':
      return <OnlinePage />;
    case 'editor':
      return <MapEditor />;
    case 'game':
      return match ? <GamePage key={match.seed} match={match} saved={saved} /> : <MainMenu />;
    case 'results':
      return <ResultsPage />;
    case 'replays':
      return <ReplaysPage />;
    case 'replay':
      return replay ? <ReplayPage key={replay.info.id} replay={replay} /> : <ReplaysPage />;
  }
}
