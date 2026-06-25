/**
 * Brand color palette for the RUMO app.
 * Use these named constants instead of raw hex strings throughout the codebase.
 */
export const Colors = {
  // Brand
  primary: '#003366',
  success: '#27AE60',
  danger: '#E74C3C',
  purple: '#8E44AD',
  orange: '#F39C12',
  blue: '#2980B9',

  // Teams-style chat colors
  teamsBlue: '#464EB8',
  teamsPurple: '#5B5FC7',

  // Backgrounds
  background: '#F4F6F8',
  white: '#FFFFFF',
  cardBackground: '#F9F9F9',

  // Text
  textPrimary: '#2C3E50',
  textMuted: '#7F8C8D',
  textLight: '#BDC3C7',
  textPlaceholder: '#95A5A6',

  // Borders
  border: '#E0E0E0',
  borderLight: '#ECEFF1',
  borderInput: '#E8E8E8',
} as const;
