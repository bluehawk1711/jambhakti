import { Text, VStack, HStack, Button } from '@expo/ui/swift-ui';
import { font, foregroundStyle, padding, frame, clipShape, lineLimit } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

interface NowPlayingProps {
  title: string;
  artist: string;
  artworkUrl: string;
  isPlaying: boolean;
}

const NowPlayingWidget = (props: NowPlayingProps, environment: WidgetEnvironment) => {
  'widget';
  return (
    <VStack modifiers={[padding({ all: 12 }), frame({ width: 172, height: 172 })]}>
      <VStack modifiers={[frame({ width: 80, height: 80 }), clipShape('roundedRectangle')]}>
        <Text modifiers={[font({ weight: 'bold', size: 32 }), foregroundStyle('#FF6B00')]}>
          {props.isPlaying ? '\u23F8' : '\u25B6\uFE0F'}
        </Text>
      </VStack>

      <VStack modifiers={[frame({ width: 172 })]}>
        <Text modifiers={[font({ weight: 'bold', size: 14 }), foregroundStyle('#000000'), lineLimit(1)]}>
          {props.title || 'No Track'}
        </Text>
        <Text modifiers={[font({ size: 11 }), foregroundStyle('#888888'), lineLimit(1)]}>
          {props.artist || ''}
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
    </VStack>
  );
};

export default createWidget<NowPlayingProps>('NowPlayingWidget', NowPlayingWidget);