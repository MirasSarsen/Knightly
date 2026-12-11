// Shared between UI and server. Values are minutes + increment in seconds.
export const timeControls=['3+0','3+2','5+0','10+5','15+10','30+30'] as const;
export type TimeControl=typeof timeControls[number];
export const isTimeControl=(x:unknown):x is TimeControl=>timeControls.some(t=>t===x);
export const colorChoices=['random','white','black'] as const;
export type ColorChoice=typeof colorChoices[number];
export const isColorChoice=(x:unknown):x is ColorChoice=>colorChoices.some(c=>c===x);
