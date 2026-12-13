import { ImageSourcePropType } from 'react-native';

export const ILLUSTRATIONS = {
  homeHeroAsl: require('../../assets/illustrations/home_hero_asl.png') as ImageSourcePropType,
  profileCover: require('../../assets/illustrations/profile_cover.png') as ImageSourcePropType,
  roleplayCoffee: require('../../assets/illustrations/roleplay_coffee.png') as ImageSourcePropType,
  roleplayHome: require('../../assets/illustrations/roleplay_home.png') as ImageSourcePropType,
  roleplayColors: require('../../assets/illustrations/roleplay_colors.png') as ImageSourcePropType,
  studioHub: require('../../assets/illustrations/studio_hub.png') as ImageSourcePropType,
} as const;

export const ROLEPLAY_THUMBNAILS: Record<string, ImageSourcePropType> = {
  morning_cafe: ILLUSTRATIONS.roleplayCoffee,
  visiting_home: ILLUSTRATIONS.roleplayHome,
  color_preference: ILLUSTRATIONS.roleplayColors,
  coffee_shop_greeting: ILLUSTRATIONS.roleplayCoffee,
  friend_home_visit: ILLUSTRATIONS.roleplayHome,
  favorite_color_chat: ILLUSTRATIONS.roleplayColors,
};
