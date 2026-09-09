import { Text, VStack, HStack, Button } from '@expo/ui/swift-ui';
import { font, foregroundStyle, padding, frame, lineLimit } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

interface QuickPlayProps {
  isPlaying: boolean;
  recentTrack: string;
  recentArtist: string;
}

const QuickPlayWidget = (props: QuickPlayProps, environment: WidgetEnvironment) => {
  'widget';
  return (
    <VStack modifiers={[padding({ all: 12 }), frame({ width: 172, height: 172 })]}>
      <Text modifiers={[font({ size: 10 }), foregroundStyle('#888888'), frame({ width: 172 })]}>
        Quick Play
      </Text>

      <VStack modifiers={[frame({ width: 172 })]}>
        <Text modifiers={[font({ weight: 'bold', size: 13 }), foregroundStyle('#000000'), lineLimit(1)]}>
          {props.recentTrack || 'No recent track'}
        </Text>
        <Text modifiers={[font({ size: 10 }), foregroundStyle('#888888'), lineLimit(1)]}>
          {props.recentArtist || ''}
        </Text>
      </VStack>

      <HStack modifiers={[frame({ width: 172 })]}>
        <Button target="prev" modifiers={[frame({ width: 40, height: 40 })]}>
          <Text modifiers={[font({ size: 18 })]}>{'\u23EE'}</Text>
        </Button>
        <Button target="toggle" modifiers={[frame({ width: 40, height: 40 })]}>
          <Text modifiers={[font({ size: 24 })]}>
            {props.isPlaying ? '\u23F8' : '\u25B6\uFE0F'}
          </Text>
        </Button>
        <Button target="next" modifiers={[frame({ width: 40, height: 40 })]}>
          <Text modifiers={[font({ size: 18 })]}>{'\u23ED'}</Text>
        </Button>
      </HStack>

      <Button target="openFavorites" modifiers={[frame({ width: 172 })]}>
        <Text modifiers={[font({ size: 11 }), foregroundStyle('#FF6B00')]}>
          Play Favorites
        </Text>
      </Button>
    </VStack>
  );
};

export default createWidget<QuickPlayProps>('QuickPlayWidget', QuickPlayWidget);