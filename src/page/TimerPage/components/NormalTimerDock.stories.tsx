import { type ComponentProps, useMemo } from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { fn } from 'storybook/test';
import NormalTimerDock from './NormalTimerDock';

type StoryLanguage = 'ko' | 'en';

interface NormalDockPreviewProps extends ComponentProps<
  typeof NormalTimerDock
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
        '일반 타이머 조작부': 'Standard timer controls',
        '보조 조작부': 'Secondary controls',
        '작전 시간 조작부': 'Prep Time controls',
        '답변 시간 조작부': 'Answer time controls',
        '답변 시간': 'Answer time',
        '작전 시간': 'Prep Time',
        '주 타이머 조작부': 'Primary timer controls',
        재생: 'Play',
        일시정지: 'Pause',
        '타이머 초기화': 'Reset timer',
      },
    },
  },
});

const PREVIEW_CONTAINER_CLASS =
  'flex min-h-40 w-full items-center justify-center p-8 md:p-12';

function NormalDockPreview(props: NormalDockPreviewProps) {
  const { language, ...dockProps } = props;
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className={PREVIEW_CONTAINER_CLASS}>
        <NormalTimerDock {...dockProps} />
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
          normalDockViewport: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'normalDockViewport', isRotated: false } },
  };
}

const meta: Meta<typeof NormalTimerDock> = {
  title: 'page/TimerPage/components/NormalTimerDock',
  component: NormalTimerDock,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    language: 'ko',
  },
  args: {
    stance: 'PROS',
    isRunning: true,
    isAnswerTimeEnabled: true,
    isAnswerTimerActive: false,
    isTimeoutOpen: false,
    onStart: fn(),
    onPause: fn(),
    onReset: fn(),
    onToggleAnswerTimer: fn(),
    onOpenTimeoutModal: fn(),
    turn: {
      isFirstRound: false,
      isLastRound: false,
      onPrev: fn(),
      onNext: fn(),
      onFinish: fn(),
    },
  },
  argTypes: {
    stance: {
      control: 'select',
      options: ['PROS', 'CONS', 'NEUTRAL'],
    },
  },
  render: function Render(args, context) {
    const language: StoryLanguage =
      context.parameters.language === 'en' ? 'en' : 'ko';

    return <NormalDockPreview {...args} language={language} />;
  },
};

export default meta;

type Story = StoryObj<typeof NormalTimerDock>;

export const ProsRunning: Story = {
  args: {
    stance: 'PROS',
    isRunning: true,
  },
};

export const ConsPaused: Story = {
  args: {
    stance: 'CONS',
    isRunning: false,
  },
};

export const NeutralPaused: Story = {
  args: {
    stance: 'NEUTRAL',
    isRunning: false,
  },
};

export const AnswerTimeOff: Story = {
  args: {
    stance: 'PROS',
    isRunning: false,
    isAnswerTimeEnabled: false,
    isAnswerTimerActive: false,
  },
};

export const AnswerPopoverActive: Story = {
  args: {
    stance: 'PROS',
    isRunning: false,
    isAnswerTimeEnabled: true,
    isAnswerTimerActive: true,
  },
};

export const ShortViewport: Story = {
  args: {
    stance: 'PROS',
    isRunning: true,
  },
  ...viewport(1024, 480),
};

export const NarrowMobile: Story = {
  args: {
    stance: 'PROS',
    isRunning: true,
  },
  ...viewport(375, 667),
};

export const English: Story = {
  args: {
    stance: 'PROS',
    isRunning: true,
  },
  parameters: {
    language: 'en',
  },
};
