// Design tokens from /app/design_guidelines.json — single source of truth.

export const colors = {
  bg: "#FDFBF7",
  surface: "#FFFFFF",
  highlight: "#FFF3E0",
  primary: "#FF6B6B",
  secondary: "#FFB703",
  accent: "#8AB17D",
  textPrimary: "#2D3142",
  textSecondary: "#9095A7",
  textDisabled: "#D1D5DB",
  streakFlame: "#FF8FA3",
  xpBar: "#FFB703",
  success: "#8AB17D",
  border: "#EFE7DA",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  pill: 9999,
};

export const fonts = {
  // Fredoka/Nunito not bundled — use platform system fonts with the right weights.
  heading: undefined as string | undefined,
  body: undefined as string | undefined,
};

export const shadow = {
  card: {
    shadowColor: "#2D3142",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
};
