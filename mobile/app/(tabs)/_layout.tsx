import { Platform } from 'react-native';
import { useColor } from '@/hooks/useColor';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { PlayerBar } from '@/components/PlayerBar';
import { View } from 'react-native';

const { Icon, Label, VectorIcon } = NativeTabs.Trigger;

export default function TabsLayout() {
  const primary = useColor('primary');
  const foreground = useColor('foreground');
  const red = primary;

  return (
    <View style={{ flex: 1 }}>
      <NativeTabs
        minimizeBehavior='onScrollDown'
labelStyle={{
      default: { color: foreground },
      selected: { color: primary },
    }}
iconColor={{
      default: foreground,
      selected: primary,
    }}
        badgeBackgroundColor={red}
        labelVisibilityMode='labeled'
        disableTransparentOnScrollEdge={true}
      >
        <NativeTabs.Trigger name='(home)'>
          {Platform.select({
            ios: <Icon sf='house.fill' />,
            android: (
              <Icon src={<VectorIcon family={MaterialIcons} name='home' />} />
            ),
          })}
          <Label>Home</Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name='albums'>
          {Platform.select({
            ios: <Icon sf='square.stack' />,
            android: (
              <Icon src={<VectorIcon family={MaterialIcons} name='album' />} />
            ),
          })}
          <Label>Albums</Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name='favorites'>
          {Platform.select({
            ios: <Icon sf='heart.fill' />,
            android: (
              <Icon src={<VectorIcon family={MaterialIcons} name='favorite' />} />
            ),
          })}
          <Label>Favorites</Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name='library'>
          {Platform.select({
            ios: <Icon sf='list.bullet' />,
            android: (
              <Icon src={<VectorIcon family={MaterialIcons} name='library-music' />} />
            ),
          })}
          <Label>Library</Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name='profile'>
          {Platform.select({
            ios: <Icon sf='person.fill' />,
            android: (
              <Icon src={<VectorIcon family={MaterialIcons} name='person' />} />
            ),
          })}
          <Label>Profile</Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name='settings'>
          {Platform.select({
            ios: <Icon sf='gear' />,
            android: (
              <Icon src={<VectorIcon family={MaterialIcons} name='settings' />} />
            ),
          })}
          <Label>Settings</Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger
          name='search'
          role={isLiquidGlassAvailable() ? 'search' : undefined}
        >
          {Platform.select({
            ios: <Icon sf='magnifyingglass' />,
            android: (
              <Icon src={<VectorIcon family={MaterialIcons} name='search' />} />
            ),
          })}
          <Label>Search</Label>
        </NativeTabs.Trigger>
      </NativeTabs>
      <PlayerBar />
    </View>
  );
}
