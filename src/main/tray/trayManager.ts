import { app, Menu, Tray, BrowserWindow, nativeImage } from 'electron'
import iconPath from '../../../resources/icon.png?asset'

let tray: Tray | null = null

export function initTray(
  mainWindow: BrowserWindow,
  onQuit: () => void
): Tray {
  if (tray) return tray

  const icon = nativeImage.createFromPath(iconPath)
  tray = new Tray(icon)
  
  tray.setToolTip('Omi')

  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  updateTrayMenu(mainWindow, onQuit)

  return tray
}

export function updateTrayMenu(mainWindow: BrowserWindow, onQuit: () => void): void {
  if (!tray) return

  const startupEnabled = app.getLoginItemSettings().openAtLogin

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show Omi',
      click: (): void => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore()
          mainWindow.show()
          mainWindow.focus()
        }
      }
    },
    {
      label: 'Run on Startup',
      type: 'checkbox',
      checked: startupEnabled,
      click: (item): void => {
        app.setLoginItemSettings({
          openAtLogin: item.checked,
          path: app.getPath('exe')
        })
      }
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: (): void => {
        onQuit()
        app.quit()
      }
    }
  ])

  tray.setContextMenu(contextMenu)
}

export function setTrayTooltip(text: string): void {
  if (tray) {
    tray.setToolTip(text)
  }
}
