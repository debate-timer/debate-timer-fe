import { type ComponentProps, useMemo } from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { fn } from 'storybook/test';
import TimeBasedTimerDock from './TimeBasedTimerDock';

type StoryLanguage = 'ko' | 'en';

interface DockPreviewProps extends ComponentProps<typeof TimeBasedTimerDock> {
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
        '자유토론 타이머 조작부': 'Open Debate timer controls',
        '찬성 타이머 조작부': 'Affirmative timer controls',
        '반대 타이머 조작부': 'Negative timer controls',
        '찬성 타이머 재생': 'Play Affirmative timer',
        '찬성 타이머 일시정지': 'Pause Affirmative timer',
        '찬성 타이머 초기화': 'Reset Affirmative timer',
        '반대 타이머 재생': 'Play Negative timer',
        '반대 타이머 일시정지': 'Pause Negative timer',
        '반대 타이머 초기화': 'Reset Negative timer',
        '보조 조작부': 'Secondary controls',
        '답변 시간': 'Answer time',
        '진영 전환': 'Switch side',
      },
    },
  },
});

const PREVIEW_CONTAINER_CLASS =
  'flex min-h-44 w-full items-end justify-center bg-neutral-50 px-4 py-10 md:px-8 short:min-h-32 short:py-6';

function DockPreview(props: DockPreviewProps) {
  const { language, ...dockProps } = props;
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className={PREVIEW_CONTAINER_CLASS}>
        <TimeBasedTimerDock {...dockProps} />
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
          timeBasedDockViewport: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: {
      viewport: { value: 'timeBasedDockViewport', isRotated: false },
    },
  };
}

const meta: Meta<typeof TimeBasedTimerDock> = {
  title: 'page/TimerPage/components/TimeBasedTimerDock',
  component: TimeBasedTimerDock,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    language: 'ko',
  },
  args: {
    selectedStance: 'PROS',
    prosControl: {
      isRunning: true,
      onStart: fn(),
      onPause: fn(),
      onReset: fn(),
    },
    consControl: {
      isRunning: false,
      onStart: fn(),
      onPause: fn(),
      onReset: fn(),
    },
    canSwitchCamp: true,
    isAnswerTimeEnabled: true,
    isAnswerTimerActive: false,
    onSwitchCamp: fn(),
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
    selectedStance: {
      control: 'inline-radio',
      options: ['PROS', 'CONS'],
    },
  },
  render: function Render(args, context) {
    const language: StoryLanguage =
      context.parameters.language === 'en' ? 'en' : 'ko';

    return <DockPreview {...args} language={language} />;
  },
};

export default meta;

type Story = StoryObj<typeof TimeBasedTimerDock>;

export const ProsSelectedRunning: Story = {};

export const ConsSelectedPaused: Story = {
  args: {
    selectedStance: 'CONS',
    prosControl: {
      isRunning: false,
      onStart: fn(),
      onPause: fn(),
      onReset: fn(),
    },
    consControl: {
      isRunning: false,
      onStart: fn(),
      onPause: fn(),
      onReset: fn(),
    },
  },
};

export const CannotSwitchCamp: Story = {
  args: {
    selectedStance: 'PROS',
    canSwitchCamp: false,
  },
};

export const AnswerDisabled: Story = {
  args: {
    selectedStance: 'PROS',
    isAnswerTimeEnabled: false,
    isAnswerTimerActive: false,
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
