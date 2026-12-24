import { type ComponentProps, useMemo } from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { fn } from 'storybook/test';
import FeedbackTimerDock from './FeedbackTimerDock';

type StoryLanguage = 'ko' | 'en';

interface FeedbackDockPreviewProps extends ComponentProps<
  typeof FeedbackTimerDock
> {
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
        '피드백 타이머 조작부': 'Feedback timer controls',
        '시간 조절 조작부': 'Time adjustment controls',
        '주 타이머 조작부': 'Primary timer controls',
        '화면 이동 조작부': 'Navigation controls',
        '-5분': '-5 min',
        '-1분': '-1 min',
        '+1분': '+1 min',
        '+5분': '+5 min',
        '5분 줄이기': 'Decrease by 5 minutes',
        '1분 줄이기': 'Decrease by 1 minute',
        '1분 늘리기': 'Increase by 1 minute',
        '5분 늘리기': 'Increase by 5 minutes',
        재생: 'Play',
        일시정지: 'Pause',
        '타이머 초기화': 'Reset timer',
        '토론 종료 화면으로 돌아가기': 'Back to debate end screen',
      },
    },
  },
});

const PREVIEW_CONTAINER_CLASS =
  'flex min-h-40 w-full items-center justify-center p-6 md:p-12';

function FeedbackDockPreview(props: FeedbackDockPreviewProps) {
  const { language, ...dockProps } = props;
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className={PREVIEW_CONTAINER_CLASS}>
        <FeedbackTimerDock {...dockProps} />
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
          feedbackDockViewport: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'feedbackDockViewport', isRotated: false } },
  };
}

const meta: Meta<typeof FeedbackTimerDock> = {
  title: 'page/TimerPage/components/FeedbackTimerDock',
  component: FeedbackTimerDock,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    language: 'ko',
  },
  args: {
    isRunning: false,
    canStart: true,
    onAdjustTime: fn(),
    onStart: fn(),
    onPause: fn(),
    onReset: fn(),
    onGoToDebateEnd: fn(),
  },
  render: function Render(args, context) {
    const language: StoryLanguage =
      context.parameters.language === 'en' ? 'en' : 'ko';

    return <FeedbackDockPreview {...args} language={language} />;
  },
};

export default meta;

type Story = StoryObj<typeof FeedbackTimerDock>;

export const Paused: Story = {};

export const Running: Story = {
  args: {
    isRunning: true,
  },
};

export const ZeroSecondsCannotStart: Story = {
  args: {
    isRunning: false,
    canStart: false,
  },
};

export const ShortViewport: Story = {
  ...viewport(1024, 480),
};

export const NarrowMobile: Story = {
  ...viewport(375, 667),
};

export const English: Story = {
  parameters: {
    language: 'en',
  },
};
