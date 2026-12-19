export const palette = {
  baseBg: "#0c0f2e",
  gold: "#FFD700",
  goldDeep: "#D4AF37",
  goldSoft: "#C9A86A",
  blueDark: "#0c2461",
  blueMid: "#1e3799",
  blueLight: "#4a69bd",
  white: "#FFFFFF",
  black: "#000000",
  textPrimary: "rgba(255,255,255,0.95)",
  textSecondary: "rgba(255,255,255,0.80)",
  shadow: "rgba(0,0,0,0.2)",
};

export const gradient = {
  primaryGold: [palette.gold, "#FFC400", palette.goldDeep],
  primaryBlue: [palette.blueDark, palette.blueMid, palette.blueLight],
  subtleGold: ["rgba(201,168,106,0.1)", "rgba(212,180,131,0.05)"],
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  xl: 28,
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
};

export const shadow = {
  soft: {
    shadowColor: palette.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  strong: {
    shadowColor: palette.goldSoft,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
};

export const brandConfig = {
  enabled: true,
  backgrounds: {
    diversScreen:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond8.png",
    hommeScreen:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond6.png",
    nouveautesScreen:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond3.png",
  },
};
