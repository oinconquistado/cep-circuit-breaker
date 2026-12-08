export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/**
 * Roda no <head>, antes da primeira pintura: aplica a escolha salva ou, sem escolha,
 * a preferência do sistema. Sem isso a página pinta clara e depois pisca para escura.
 */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}`;
