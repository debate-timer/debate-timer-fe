import { useMemo } from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { fn } from 'storybook/test';
import DTRightArrow from '../../../components/icons/RightArrow';
import TimerSubDock, { TimerSubDockButton } from './TimerSubDock';

type StoryLanguage = 'ko' | 'en';
type SubDockStoryVariant = 'normal' | 'active' | 'disabled' | 'iconOnly';

interface SubDockPreviewProps {
  language: StoryLanguage;
  variant: SubDockStoryVariant;
  ariaLabel?: string;
  onAnswerTimeClick: () => void;
  onPrepTimeClick: () => void;
  onReturnEndClick: () => void;
}

const STORY_I18N = createInstance();
void STORY_I18N.init({
  lng: 'ko',
  fallbackLng: 'ko',
  resources: {
    ko: { translation: {} },
    en: {
      translation: {
        '보조 조작부': 'Secondary controls',
        '화면 이동 조작부': 'Navigation controls',
        '답변 시간': 'Answer time',
        '답변시간 타이머 시작': 'Start Answer Timer',
        '작전 시간': 'Prep Time',
        '작전 시간 사용': 'Prep Time',
        '현재 차례에서는 사용할 수 없음': 'Unavailable in the current round',
        '토론 종료 화면으로 돌아가기': 'Back to debate end screen',
      },
    },
  },
});

const PREVIEW_CONTAINER_CLASS =
  'flex min-h-40 w-full items-center justify-center p-10';

const handleAnswerTimeClick = fn();
const handlePrepTimeClick = fn();
const handleReturnEndClick = fn();

function SubDockContent(props: Omit<SubDockPreviewProps, 'language'>) {
  const {
    variant,
    ariaLabel,
    onAnswerTimeClick,
    onPrepTimeClick,
    onReturnEndClick,
  } = props;
  const { t } = useTranslation();

  if (variant === 'iconOnly') {
    return (
      <TimerSubDock aria-label={ariaLabel ?? t('화면 이동 조작부')}>
        <TimerSubDockButton
          iconOnly
          aria-label={t('토론 종료 화면으로 돌아가기')}
          tooltipContent={t('토론 종료 화면으로 돌아가기')}
          onClick={onReturnEndClick}
        >
          <DTRightArrow aria-hidden="true" className="size-5" />
        </TimerSubDockButton>
      </TimerSubDock>
    );
  }

  if (variant === 'active') {
    return (
      <TimerSubDock aria-label={ariaLabel}>
        <TimerSubDockButton
          aria-label={t('답변 시간')}
          tooltipContent={t('답변시간 타이머 시작')}
          shortcut="Shift"
          isActive
          onClick={onAnswerTimeClick}
        >
          {t('답변 시간')}
        </TimerSubDockButton>
        <TimerSubDockButton
          aria-label={t('작전 시간')}
          tooltipContent={t('작전 시간 사용')}
          shortcut="Enter"
          isActive={false}
          onClick={onPrepTimeClick}
        >
          {t('작전 시간')}
        </TimerSubDockButton>
      </TimerSubDock>
    );
  }

  if (variant === 'disabled') {
    return (
      <TimerSubDock aria-label={ariaLabel}>
        <TimerSubDockButton
          aria-label={t('답변 시간')}
          tooltipContent={t('현재 차례에서는 사용할 수 없음')}
          shortcut="Shift"
          disabled
          onClick={onAnswerTimeClick}
        >
          {t('답변 시간')}
        </TimerSubDockButton>
        <TimerSubDockButton
          aria-label={t('작전 시간')}
          tooltipContent={t('현재 차례에서는 사용할 수 없음')}
          shortcut="Enter"
          disabled
          onClick={onPrepTimeClick}
        >
          {t('작전 시간')}
        </TimerSubDockButton>
      </TimerSubDock>
    );
  }

  return (
    <TimerSubDock aria-label={ariaLabel}>
      <TimerSubDockButton
        aria-label={t('답변 시간')}
        tooltipContent={t('답변시간 타이머 시작')}
        shortcut="Shift"
        onClick={onAnswerTimeClick}
      >
        {t('답변 시간')}
      </TimerSubDockButton>
      <TimerSubDockButton
        aria-label={t('작전 시간')}
        tooltipContent={t('작전 시간 사용')}
        shortcut="Enter"
        onClick={onPrepTimeClick}
      >
        {t('작전 시간')}
      </TimerSubDockButton>
    </TimerSubDock>
  );
}

function SubDockPreview(props: SubDockPreviewProps) {
  const { language, ...contentProps } = props;
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className={PREVIEW_CONTAINER_CLASS}>
        <SubDockContent {...contentProps} />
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
          subDockViewport: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'subDockViewport', isRotated: false } },
  };
}

function createStoryRenderer(variant: SubDockStoryVariant): Story['render'] {
  return function Render(args, context) {
    const language: StoryLanguage =
      context.parameters.language === 'en' ? 'en' : 'ko';

    return (
      <SubDockPreview
        language={language}
        variant={variant}
        ariaLabel={args['aria-label']}
        onAnswerTimeClick={handleAnswerTimeClick}
        onPrepTimeClick={handlePrepTimeClick}
        onReturnEndClick={handleReturnEndClick}
      />
    );
  };
}

const meta: Meta<typeof TimerSubDock> = {
  title: 'page/TimerPage/components/TimerSubDock',
  component: TimerSubDock,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    language: 'ko',
  },
  render: createStoryRenderer('normal'),
};

export default meta;

type Story = StoryObj<typeof TimerSubDock>;

export const NormalSubButtons: Story = {};

export const ActiveToggleState: Story = {
  render: createStoryRenderer('active'),
};

export const DisabledButtons: Story = {
  render: createStoryRenderer('disabled'),
};

export const IconOnlyButton: Story = {
  render: createStoryRenderer('iconOnly'),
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
