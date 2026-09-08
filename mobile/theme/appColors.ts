import { Colors } from "./colors";

const lightAppColors = {
  ...Colors.light,

  // Player specific
  playerBackground: "#FFFFFF",
  playerText: "#000000",
  playerSeekTrack: "#E4E4E7",
  playerSeekThumb: "#18181B",
  playerSeekFilled: "#18181B",

  // Card specific
  songCardBackground: "#F2F2F7",
  songCardText: "#000000",
  songCardSubtext: "#71717A",

  // Header
  headerBackground: "#FFFFFF",
  headerText: "#000000",

  // Onboarding
  onboardingBackground: "#FFFFFF",
  onboardingTitle: "#000000",
  onboardingDescription: "#71717A",

  // Auth
  authBackground: "#FFFFFF",
  authCardBackground: "#F2F2F7",
  authInputBackground: "#E4E4E7",
  authInputText: "#000000",
  authInputPlaceholder: "#71717A",

  // Offline
  offlineBackground: "#FFFFFF",
  offlineText: "#000000",
  offlineSubtext: "#71717A",

  // Tab bar
  tabBarBackground: "#F2F2F7",
  tabBarBorder: "#C6C6C8",

  // Audio player (BNA)
  audioPlayerTrack: "#E4E4E7",
  audioPlayerFilled: "#18181B",
  audioPlayerThumb: "#18181B",
};

const darkAppColors = {
  ...Colors.dark,

  // Player specific
  playerBackground: "#000000",
  playerText: "#FFFFFF",
  playerSeekTrack: "#38383A",
  playerSeekThumb: "#FFFFFF",
  playerSeekFilled: "#FFFFFF",

  // Card specific
  songCardBackground: "#1C1C1E",
  songCardText: "#FFFFFF",
  songCardSubtext: "#A1A1AA",

  // Header
  headerBackground: "#000000",
  headerText: "#FFFFFF",

  // Onboarding
  onboardingBackground: "#000000",
  onboardingTitle: "#FFFFFF",
  onboardingDescription: "#A1A1AA",

  // Auth
  authBackground: "#000000",
  authCardBackground: "#1C1C1E",
  authInputBackground: "rgba(255, 255, 255, 0.15)",
  authInputText: "#FFFFFF",
  authInputPlaceholder: "#A1A1AA",

  // Offline
  offlineBackground: "#000000",
  offlineText: "#FFFFFF",
  offlineSubtext: "#A1A1AA",

  // Tab bar
  tabBarBackground: "#1C1C1E",
  tabBarBorder: "#38383A",

  // Audio player (BNA)
  audioPlayerTrack: "#38383A",
  audioPlayerFilled: "#FFFFFF",
  audioPlayerThumb: "#FFFFFF",
};

export const AppColors = {
  light: lightAppColors,
  dark: darkAppColors,
};

export type AppColorKeys = keyof typeof lightAppColors;
