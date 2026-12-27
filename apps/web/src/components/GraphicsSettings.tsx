import { useApp } from '../stores/appStore';
import { GRAPHICS_QUALITIES, QUALITY, type GraphicsQuality, type RendererKind } from '../game/render/quality';
import { gpu } from '../game/gpu';
import { useT } from '../i18n';

/** 2D / 3D switch and the quality of the active renderer (Settings page and pause menu). */
export function GraphicsSettings() {
  const { settings, updateSettings } = useApp();
  const t = useT();
  const is3d = settings.renderer === '3d';
  const chip = is3d ? gpu() : null;
  return (
    <>
      <label className="flex items-center justify-between gap-4">
        <span>{t('Battlefield graphics')}</span>
        <select
          className="field"
          value={settings.renderer}
          onChange={(e) => updateSettings({ renderer: e.target.value as RendererKind })}
          data-testid="renderer"
        >
          <option value="3d">3D</option>
          <option value="2d">{t('2D (classic, fastest)')}</option>
        </select>
      </label>
      <label
        className="flex items-center justify-between gap-4"
        title={t(
          is3d
            ? 'Low: no shadows (slow machines). Medium: shadows and glow. High: also ambient occlusion and the smoothest edges — needs a dedicated graphics card.'
            : 'Low: few particles, no scorch marks, no anti-aliasing (for slow machines). Anti-aliasing changes apply from the next match.',
        )}
      >
        <span>{t('Graphics quality')}</span>
        <select
          className="field"
          value={is3d ? settings.graphicsQuality3d : settings.graphicsQuality}
          onChange={(e) => {
            const q = e.target.value as GraphicsQuality;
            updateSettings(is3d ? { graphicsQuality3d: q } : { graphicsQuality: q });
          }}
          data-testid="graphics-quality"
        >
          {GRAPHICS_QUALITIES.map((q) => (
            <option key={q} value={q}>
              {t(QUALITY[q].label)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center justify-between gap-4">
        <span>{t('Show FPS counter')}</span>
        <input type="checkbox" checked={settings.fpsCounter} onChange={(e) => updateSettings({ fpsCounter: e.target.checked })} />
      </label>
      {chip && (
        <div className="text-xs opacity-70" data-testid="gpu">
          {t('Drawn by')}: {chip.name}
          {chip.integrated && (
            <p className="mt-1">
              {t(
                'This is a graphics chip built into the processor. If your computer also has a graphics card: Windows Settings › System › Display › Graphics, add your browser, choose High performance, then restart the browser.',
              )}
            </p>
          )}
        </div>
      )}
    </>
  );
}
