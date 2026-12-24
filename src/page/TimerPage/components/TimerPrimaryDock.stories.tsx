import { type ComponentProps, useMemo } from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { fn } from 'storybook/test';
import TimerPrimaryDock from './TimerPrimaryDock';

type StoryLanguage = 'ko' | 'en';

interface DockPreviewProps extends ComponentProps<typeof TimerPrimaryDock> {
  language: StoryLanguage;
}

const STORY_I18N = createInstance();
void STORY_I18N.init({
  lng: 'ko',
  fallbackLng: 'ko',
  resources: {
    ko: { translation: {} },
    en: {
      translation: {
        '주 타이머 조작부': 'Primary timer controls',
        재생: 'Play',
        일시정지: 'Pause',
        '타이머 초기화': 'Reset timer',
      },
    },
  },
});

const PREVIEW_CONTAINER_CLASS =
  'flex min-h-40 items-center justify-center p-12';

function DockPreview(props: DockPreviewProps) {
  const { language, ...dockProps } = props;
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className={PREVIEW_CONTAINER_CLASS}>
        <TimerPrimaryDock {...dockProps} />
      </div>
    </I18nextProvider>
  );
}

function viewport(
  width: number,
  height: number,
  language: StoryLanguage = 'ko',
): Pick<Story, 'parameters' | 'globals'> {
  return {
    parameters: {
      layout: 'fullscreen',
      language,
      docs: { story: { inline: false, iframeHeight: height } },
      viewport: {
        options: {
          dockViewport: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'dockViewport', isRotated: false } },
  };
}

const meta: Meta<typeof TimerPrimaryDock> = {
  title: 'page/TimerPage/components/TimerPrimaryDock',
  component: TimerPrimaryDock,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    language: 'ko',
  },
  args: {
    isRunning: false,
    tone: 'PROS',
    isDisabled: false,
    isPlayDisabled: false,
    playPauseShortcut: 'Space',
    resetShortcut: 'R',
    onStart: fn(),
    onPause: fn(),
    onReset: fn(),
  },
  argTypes: {
    tone: {
      control: 'select',
      options: ['PROS', 'CONS', 'NEUTRAL', 'BRAND'],
    },
  },
  render: function Render(args, context) {
    const language: StoryLanguage =
      context.parameters.language === 'en' ? 'en' : 'ko';

    return <DockPreview {...args} language={language} />;
  },
};

export default meta;

type Story = StoryObj<typeof TimerPrimaryDock>;

export const ProsPaused: Story = {};

export const ProsRunning: Story = {
  args: {
    isRunning: true,
    tone: 'PROS',
  },
};

export const ConsRunning: Story = {
  args: {
    isRunning: true,
    tone: 'CONS',
  },
};

export const NeutralPaused: Story = {
  args: {
    isRunning: false,
    tone: 'NEUTRAL',
  },
};

export const BrandFeedback: Story = {
  args: {
    isRunning: false,
    tone: 'BRAND',
  },
};

export const DisabledNonSpeaking: Story = {
  args: {
    isRunning: false,
    tone: 'CONS',
    isDisabled: true,
  },
};

export const ShortViewport: Story = {
  args: {
    isRunning: false,
    tone: 'PROS',
  },
  ...viewport(1024, 480),
};

export const English: Story = {
  args: {
    isRunning: false,
    tone: 'PROS',
  },
  parameters: {
    language: 'en',
  },
};
