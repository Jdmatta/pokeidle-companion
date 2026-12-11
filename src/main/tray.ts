import { Menu, Tray, nativeImage } from 'electron';
import fs from 'node:fs';

export interface TrayCallbacks {
  onShowWindow: () => void;
  onReloadActive: () => void;
  onQuit: () => void;
}

export function createAppTray(iconPath: string, callbacks: TrayCallbacks): Tray {
  const image = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath)
    : nativeImage.createEmpty();

  const tray = new Tray(image);
  tray.setToolTip('PokeIdle Companion — Rodando em segundo plano');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Abrir PokeIdle Companion',
      click: () => callbacks.onShowWindow()
    },
    {
      label: 'Recarregar conta ativa',
      click: () => callbacks.onReloadActive()
    },
    { type: 'separator' },
    {
      label: 'Sair de verdade',
      click: () => callbacks.onQuit()
    }
  ]);

  tray.setContextMenu(menu);
  tray.on('click', () => callbacks.onShowWindow());
  tray.on('double-click', () => callbacks.onShowWindow());

  return tray;
}
