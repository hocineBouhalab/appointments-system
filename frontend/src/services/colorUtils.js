export const stringToColor = (str) => {
  if (!str) return "#3b82f6"; // Fallback blue
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  const s = 65 + (Math.abs(hash) % 20); // 65% to 85%
  const l = 45 + (Math.abs(hash) % 15); // 45% to 60%
  
  return `hsl(${h}, ${s}%, ${l}%)`;
};
