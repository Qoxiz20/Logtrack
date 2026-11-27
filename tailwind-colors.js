// LHG colour tokens: paste this `colors` block into theme.extend in tailwind.config.js (keep your fontFamily etc.).
// Screens use these names only (bg-pine, text-muted, border-line…), never a colour code. Master copy: LHG Journey.
module.exports = {
  ink: '#1A2433',
  navy: '#1E3A5F',
  canvas: '#F2F4F3',
  line: 'rgba(26, 36, 51, 0.13)',
  muted: '#5D6B7A',
  pine: { DEFAULT: '#145C4B', dark: '#0E4538', soft: '#E3EFEA', patch: '#BFE0D2' },
  amber: { DEFAULT: '#A86412', soft: '#FBF0DE', ink: '#6E420C' },
  rose: { DEFAULT: '#A8322B', soft: '#F8E5E3', ink: '#7A231E', patch: '#F3CFCB', light: '#FF8A80' },
  sky: { DEFAULT: '#2F5D8A', soft: '#E4ECF4', ink: '#24476A', patch: '#CFE3F2' },
  gold: { DEFAULT: '#E9C46A', soft: '#FBF3DC', text: '#8A6A12', ink: '#6E5208', deep: '#3D2E05', patch: '#F2D58A' },
  silver: { DEFAULT: '#C9CED6', soft: '#EEF0F3', text: '#4B5563', ink: '#374151', patch: '#DADFE5' },
};
// In tailwind.config.js:  const lhg = require('./tailwind-colors');  …  theme: { extend: { colors: lhg } }
