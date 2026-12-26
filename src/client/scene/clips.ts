/** Every animation the game plays. `scripts/slim-assets.mjs` cuts the animation library down to these. */
export const CLIPS = [
  'A_TPose', // the matching pose used to move clips onto our soldier
  'Crouch_Fwd_Loop', 'Crouch_Idle_Loop', 'Death01', 'Jog_Fwd_Loop', 'Jump_Loop', 'Jump_Start',
  'Pistol_Aim_Down', 'Pistol_Aim_Neutral', 'Pistol_Aim_Up', 'Pistol_Idle_Loop', 'Pistol_Reload', 'Sprint_Loop',
] as const;
export type ClipName = (typeof CLIPS)[number];
