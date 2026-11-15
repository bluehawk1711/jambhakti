/**
 * react-native stub — the auth store only needs Platform (to pick
 * SecureStore vs AsyncStorage). "ios" exercises the SecureStore path.
 */
export const Platform = {
  OS: "ios",
  select: (spec) => spec.ios ?? spec.default,
};

export default { Platform };
