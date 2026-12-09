export const themes = {
  green: 'Verde Nexus (padrão)',
  mono: 'Branco e preto',
  blue: 'Azul e preto',
  amber: 'Dourado e preto',
};

const browserTheme = 'nexus-browser-theme';
const preferenceKey = user => 'nexus-appearance-v1:' + user;

export function readAppearance(user) {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey(user)) || '{}');
    return {
      theme: Object.hasOwn(themes, saved.theme) ? saved.theme : 'green',
      density: saved.density === 'compact' ? 'compact' : 'comfortable',
    };
  } catch {
    return {theme: 'green', density: 'comfortable'};
  }
}

export function applyAppearance({theme, density}) {
  document.documentElement.dataset.nexusTheme = theme;
  document.documentElement.dataset.nexusDensity = density;
  try { localStorage.setItem(browserTheme, theme); } catch {}
}

export function saveAppearance(user, settings) {
  applyAppearance(settings);
  try { localStorage.setItem(preferenceKey(user), JSON.stringify(settings)); } catch {}
}

// Run before the page paints so login and its animation use the last chosen palette.
export const themeBootstrap = `try{const t=localStorage.getItem(${JSON.stringify(browserTheme)});if(${JSON.stringify(Object.keys(themes))}.includes(t))document.documentElement.dataset.nexusTheme=t}catch{}`;
